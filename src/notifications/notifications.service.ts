import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationShutdown,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  NotificationChannel,
  NotificationStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { SMS_PROVIDER, SmsProvider } from './sms-provider';
import { EMAIL_PROVIDER, EmailProvider } from './email-provider';
import {
  EMAIL_ONLY_TEMPLATE_KEYS,
  NOTIFICATION_TEMPLATES,
  NotificationTemplateKey,
  NotificationTemplateParams,
  SECRET_TEMPLATE_KEYS,
  renderEmailMetadata,
} from './templates';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
import { DemoOutboxService } from './demo-outbox.service';

const DAILY_SMS_CAP = 10;
const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_INTERVAL_MS = 5 * 60 * 1000;
const RETRY_WINDOW_MS = 60 * 60 * 1000;
const STUCK_PENDING_AGE_MS = 5 * 60 * 1000;
const RETENTION_DAYS_MS = 90 * DAY_MS;
const PROVIDER_CALL_TIMEOUT_MS = 10_500;
const SHUTDOWN_FLUSH_TIMEOUT_MS = 5_000;
const MAX_RETRY_ATTEMPTS = 3;

export interface NotifyOptions {
  userId?: number | null;
  channels: NotificationChannel[];
  templateKey: NotificationTemplateKey;
  params?: NotificationTemplateParams;
  destinations?: {
    sms?: string | null;
    email?: string | null;
  };
  secret?: boolean;
}

export function resolveNotificationDrivers(): {
  smsDriver: 'log' | 'sparrow';
  emailDriver: 'log' | 'smtp';
} {
  const smsRaw = (process.env.NOTIFY_SMS_DRIVER || 'log').trim().toLowerCase();
  const emailRaw = (process.env.NOTIFY_EMAIL_DRIVER || 'log')
    .trim()
    .toLowerCase();
  const demoMode = process.env.DEMO_MODE === '1';

  if (process.env.NODE_ENV === 'production' && !demoMode) {
    if (smsRaw === 'log' || emailRaw === 'log') {
      throw new Error('Production needs real SMS and email drivers');
    }
  }

  if (smsRaw !== 'log' && smsRaw !== 'sparrow') {
    throw new Error(`Unsupported NOTIFY_SMS_DRIVER: ${smsRaw}`);
  }

  if (emailRaw !== 'log' && emailRaw !== 'smtp') {
    throw new Error(`Unsupported NOTIFY_EMAIL_DRIVER: ${emailRaw}`);
  }

  return {
    smsDriver: smsRaw,
    emailDriver: emailRaw,
  };
}

@Injectable()
export class NotificationsService
  implements OnModuleInit, OnModuleDestroy, OnApplicationShutdown
{
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pendingDeliveries = new Set<Promise<void>>();
  private retryTimer: NodeJS.Timeout | null = null;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private isRetrying = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SMS_PROVIDER) private smsProvider: SmsProvider,
    @Inject(EMAIL_PROVIDER) private emailProvider: EmailProvider,
    @Optional() private readonly demoOutbox?: DemoOutboxService,
  ) {}

  private runWithTemplateKey<T>(
    templateKey: string,
    task: () => Promise<T>,
  ): Promise<T> {
    return this.demoOutbox
      ? this.demoOutbox.runWithTemplateKey(templateKey, task)
      : task();
  }

  onModuleInit(): void {
    this.assertProductionDrivers();

    if (!this.retryTimer) {
      this.retryTimer = setInterval(() => {
        void this.processRetryQueue().catch(() => undefined);
      }, RETRY_INTERVAL_MS);
      this.retryTimer.unref();
    }

    if (!this.cleanupTimer) {
      this.cleanupTimer = setInterval(() => {
        void this.pruneOldNotifications().catch(() => undefined);
      }, DAY_MS);
      this.cleanupTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Awaits all in-flight detached provider deliveries until settled.
   */
  async flush(): Promise<void> {
    while (this.pendingDeliveries.size > 0) {
      const batch = Array.from(this.pendingDeliveries);
      await Promise.allSettled(batch);
    }
  }

  /**
   * Flushes in-flight detached deliveries for up to 5 seconds during NestJS shutdown.
   */
  async onApplicationShutdown(): Promise<void> {
    if (this.pendingDeliveries.size === 0) {
      return;
    }

    let timeoutId: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.flush(),
        new Promise<void>((resolve) => {
          timeoutId = setTimeout(resolve, SHUTDOWN_FLUSH_TIMEOUT_MS);
        }),
      ]);
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  }

  private trackDelivery(task: () => Promise<void>): void {
    let promiseRef!: Promise<void>;
    promiseRef = (async () => {
      try {
        await task();
      } catch (error) {
        const safeMsg = this.truncateAndRedactError(error, []);
        this.logger.error(`Detached notification dispatch error: ${safeMsg}`);
      } finally {
        this.pendingDeliveries.delete(promiseRef);
      }
    })();

    this.pendingDeliveries.add(promiseRef);
  }

  /**
   * Validates driver environment selection; throws in production if log drivers are selected.
   */
  assertProductionDrivers(): {
    smsDriver: 'log' | 'sparrow';
    emailDriver: 'log' | 'smtp';
  } {
    return resolveNotificationDrivers();
  }

  /**
   * Allows replacing transport providers at runtime (primarily for automated verification tests).
   */
  setProviders(providers: {
    smsProvider?: SmsProvider;
    emailProvider?: EmailProvider;
  }): { smsProvider: SmsProvider; emailProvider: EmailProvider } {
    const previous = {
      smsProvider: this.smsProvider,
      emailProvider: this.emailProvider,
    };
    if (providers.smsProvider) {
      this.smsProvider = providers.smsProvider;
    }
    if (providers.emailProvider) {
      this.emailProvider = providers.emailProvider;
    }
    return previous;
  }

  private normalizePhone(phone: string): string {
    const digits = String(phone || '').replace(/[^0-9]/g, '');
    return digits || String(phone || '').trim();
  }

  private truncateAndRedactError(
    error: unknown,
    sensitiveValues: Array<string | undefined | null>,
  ): string {
    let message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'Notification delivery failed';

    for (const rawSecret of sensitiveValues) {
      if (rawSecret && rawSecret.trim() !== '') {
        message = message.split(rawSecret).join('[redacted]');
        if (rawSecret.trim() !== rawSecret) {
          message = message.split(rawSecret.trim()).join('[redacted]');
        }
      }
    }

    // Strip any leaked 10-digit phone numbers or email addresses as defense in depth
    message = message
      .replace(/\b\d{10}\b/g, '[redacted]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]')
      .replace(/\s+/g, ' ')
      .trim();

    if (!message) {
      message = 'Notification delivery failed';
    }

    return message.slice(0, 255);
  }

  private async runWithTimeout(task: () => Promise<void>): Promise<void> {
    let timeoutId: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        task(),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            reject(new Error('Notification provider timed out'));
          }, PROVIDER_CALL_TIMEOUT_MS);
          timeoutId.unref();
        }),
      ]);
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  }

  private storedParamsValue(
    isSecret: boolean,
    params?: NotificationTemplateParams,
  ): Prisma.InputJsonValue | typeof Prisma.DbNull {
    if (isSecret) {
      return Prisma.DbNull;
    }
    return (params ?? {}) as Prisma.InputJsonValue;
  }

  /**
   * Inserts notification rows immediately, then starts SMS/EMAIL provider calls in detached promises.
   * Never throws and never persists secret parameters or message bodies.
   */
  async notify(options: NotifyOptions): Promise<void> {
    const detachedTasks: Array<() => Promise<void>> = [];

    try {
      const {
        userId = null,
        channels,
        templateKey,
        params = {},
        destinations = {},
        secret = false,
      } = options;

      const templateFn = NOTIFICATION_TEMPLATES[templateKey];
      if (!templateFn) {
        this.logger.warn(`Unknown notification template key: ${String(templateKey)}`);
        return;
      }

      const uniqueChannels = Array.from(new Set(channels));
      const storedParams = this.storedParamsValue(secret, params);

      for (const channel of uniqueChannels) {
        if (channel === NotificationChannel.IN_APP) {
          if (!userId) {
            continue;
          }
          await this.prisma.notification.create({
            data: {
              userId,
              channel: NotificationChannel.IN_APP,
              templateKey,
              params: storedParams,
              destination: String(userId).slice(0, 120),
              status: NotificationStatus.SENT,
              attempts: 1,
              sentAt: new Date(),
            },
          });
          continue;
        }

        if (channel === NotificationChannel.SMS) {
          if (EMAIL_ONLY_TEMPLATE_KEYS.includes(templateKey)) {
            continue;
          }

          const rawSms = destinations.sms;
          if (!rawSms || !rawSms.trim()) {
            continue;
          }
          const destination = this.normalizePhone(rawSms).slice(0, 120);
          const dayAgo = new Date(Date.now() - DAY_MS);

          // 1. Check daily SMS cap (10 per destination in rolling 24h)
          const recentSmsCount = await this.prisma.notification.count({
            where: {
              channel: NotificationChannel.SMS,
              destination,
              createdAt: { gte: dayAgo },
            },
          });

          if (recentSmsCount >= DAILY_SMS_CAP) {
            await this.prisma.notification.create({
              data: {
                userId,
                channel: NotificationChannel.SMS,
                templateKey,
                params: storedParams,
                destination,
                status: NotificationStatus.SKIPPED,
                attempts: 0,
                lastError: 'Daily SMS cap reached',
              },
            });
            continue;
          }

          // 2. Insert PENDING row before attempting external transport
          const pendingRow = await this.prisma.notification.create({
            data: {
              userId,
              channel: NotificationChannel.SMS,
              templateKey,
              params: storedParams,
              destination,
              status: NotificationStatus.PENDING,
              attempts: 0,
            },
          });

          // 3. Queue detached SMS delivery to run after notify() returns
          const smsText = templateFn(params);
          detachedTasks.push(async () => {
            try {
              await this.runWithTimeout(() =>
                this.runWithTemplateKey(templateKey, () =>
                  this.smsProvider.send(destination, smsText),
                ),
              );
              await this.prisma.notification
                .update({
                  where: { id: pendingRow.id },
                  data: {
                    status: NotificationStatus.SENT,
                    attempts: 1,
                    sentAt: new Date(),
                    lastError: null,
                  },
                })
                .catch(() => undefined);
            } catch (error) {
              const safeError = this.truncateAndRedactError(error, [
                destination,
                rawSms,
                smsText,
                typeof params?.code === 'string' ? params.code : undefined,
                process.env.SPARROW_TOKEN,
              ]);
              await this.prisma.notification
                .update({
                  where: { id: pendingRow.id },
                  data: {
                    status: NotificationStatus.FAILED,
                    attempts: 1,
                    lastError: safeError,
                  },
                })
                .catch(() => undefined);
              this.logger.warn(
                `SMS notification ${pendingRow.id} (${templateKey}) failed: ${safeError}`,
              );
            }
          });
          continue;
        }

        if (channel === NotificationChannel.EMAIL) {
          const rawEmail = destinations.email?.trim().toLowerCase();
          if (!rawEmail) {
            continue;
          }
          const destination = rawEmail.slice(0, 120);

          const pendingRow = await this.prisma.notification.create({
            data: {
              userId,
              channel: NotificationChannel.EMAIL,
              templateKey,
              params: storedParams,
              destination,
              status: NotificationStatus.PENDING,
              attempts: 0,
            },
          });

          const { subject, text, from } = renderEmailMetadata(
            templateKey,
            params,
          );
          detachedTasks.push(async () => {
            try {
              await this.runWithTimeout(() =>
                this.runWithTemplateKey(templateKey, () =>
                  this.emailProvider.send(destination, subject, text, from),
                ),
              );
              await this.prisma.notification
                .update({
                  where: { id: pendingRow.id },
                  data: {
                    status: NotificationStatus.SENT,
                    attempts: 1,
                    sentAt: new Date(),
                    lastError: null,
                  },
                })
                .catch(() => undefined);
            } catch (error) {
              const safeError = this.truncateAndRedactError(error, [
                destination,
                text,
                subject,
                typeof params?.inviteCode === 'string'
                  ? params.inviteCode
                  : undefined,
                process.env.SMTP_PASS,
                process.env.SMTP_USER,
              ]);
              await this.prisma.notification
                .update({
                  where: { id: pendingRow.id },
                  data: {
                    status: NotificationStatus.FAILED,
                    attempts: 1,
                    lastError: safeError,
                  },
                })
                .catch(() => undefined);
              this.logger.warn(
                `Email notification ${pendingRow.id} (${templateKey}) failed: ${safeError}`,
              );
            }
          });
        }
      }
    } catch (error) {
      const safeMsg = this.truncateAndRedactError(error, [
        options?.destinations?.sms,
        options?.destinations?.email,
      ]);
      this.logger.error(`Notification dispatch error: ${safeMsg}`);
    }

    for (const task of detachedTasks) {
      this.trackDelivery(task);
    }
  }

  /**
   * Direct email delivery helper backing MailerService compatibility without persisting secret bodies.
   */
  async deliverRawEmail(
    to: string,
    subject: string,
    text: string,
    from?: string,
  ): Promise<void> {
    await this.runWithTimeout(() =>
      this.emailProvider.send(to, subject, text, from),
    );
  }

  /**
   * Re-sends FAILED non-secret rows and stuck PENDING (> 5m) non-secret rows with attempts < 3 within 1 hour.
   * Marks stuck PENDING secret rows older than 5 minutes as FAILED with 'Delivery interrupted' without retrying.
   */
  async processRetryQueue(): Promise<number> {
    if (this.isRetrying) {
      return 0;
    }
    this.isRetrying = true;
    let processedCount = 0;

    try {
      const nowMs = Date.now();
      const oneHourAgo = new Date(nowMs - RETRY_WINDOW_MS);
      const fiveMinutesAgo = new Date(nowMs - STUCK_PENDING_AGE_MS);

      await this.prisma.notification.updateMany({
        where: {
          status: NotificationStatus.PENDING,
          channel: { in: [NotificationChannel.SMS, NotificationChannel.EMAIL] },
          createdAt: { lt: fiveMinutesAgo },
          OR: [
            { templateKey: { in: [...SECRET_TEMPLATE_KEYS] } },
            { params: { equals: Prisma.DbNull } },
          ],
        },
        data: {
          status: NotificationStatus.FAILED,
          lastError: 'Delivery interrupted',
        },
      });

      const candidates = await this.prisma.notification.findMany({
        where: {
          channel: { in: [NotificationChannel.SMS, NotificationChannel.EMAIL] },
          attempts: { lt: MAX_RETRY_ATTEMPTS },
          createdAt: { gte: oneHourAgo },
          templateKey: { notIn: [...SECRET_TEMPLATE_KEYS] },
          params: { not: Prisma.DbNull },
          OR: [
            { status: NotificationStatus.FAILED },
            {
              status: NotificationStatus.PENDING,
              createdAt: { lt: fiveMinutesAgo },
            },
          ],
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 50,
      });

      for (const row of candidates) {
        const key = row.templateKey as NotificationTemplateKey;
        if (
          SECRET_TEMPLATE_KEYS.includes(key) ||
          row.params === null ||
          typeof row.params !== 'object' ||
          Array.isArray(row.params)
        ) {
          continue;
        }

        const templateFn = NOTIFICATION_TEMPLATES[key];
        if (!templateFn) {
          continue;
        }

        const params = row.params as NotificationTemplateParams;
        const nextAttempts = row.attempts + 1;

        if (row.channel === NotificationChannel.SMS) {
          const text = templateFn(params);
          try {
            await this.runWithTimeout(() =>
              this.runWithTemplateKey(key, () =>
                this.smsProvider.send(row.destination, text),
              ),
            );
            await this.prisma.notification.update({
              where: { id: row.id },
              data: {
                status: NotificationStatus.SENT,
                attempts: nextAttempts,
                sentAt: new Date(),
                lastError: null,
              },
            });
          } catch (error) {
            const safeError = this.truncateAndRedactError(error, [
              row.destination,
              text,
              process.env.SPARROW_TOKEN,
            ]);
            await this.prisma.notification.update({
              where: { id: row.id },
              data: {
                status: NotificationStatus.FAILED,
                attempts: nextAttempts,
                lastError: safeError,
              },
            });
          }
          processedCount++;
          continue;
        }

        if (row.channel === NotificationChannel.EMAIL) {
          const { subject, text, from } = renderEmailMetadata(key, params);
          try {
            await this.runWithTimeout(() =>
              this.runWithTemplateKey(key, () =>
                this.emailProvider.send(row.destination, subject, text, from),
              ),
            );
            await this.prisma.notification.update({
              where: { id: row.id },
              data: {
                status: NotificationStatus.SENT,
                attempts: nextAttempts,
                sentAt: new Date(),
                lastError: null,
              },
            });
          } catch (error) {
            const safeError = this.truncateAndRedactError(error, [
              row.destination,
              text,
              subject,
              process.env.SMTP_PASS,
              process.env.SMTP_USER,
            ]);
            await this.prisma.notification.update({
              where: { id: row.id },
              data: {
                status: NotificationStatus.FAILED,
                attempts: nextAttempts,
                lastError: safeError,
              },
            });
          }
          processedCount++;
        }
      }
    } catch (error) {
      const safeMsg = this.truncateAndRedactError(error, []);
      this.logger.error(`Notification retry queue error: ${safeMsg}`);
    } finally {
      this.isRetrying = false;
    }

    return processedCount;
  }

  /**
   * Deletes notification records older than 90 days.
   */
  async pruneOldNotifications(): Promise<number> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS_MS);
    const deleted = await this.prisma.notification.deleteMany({
      where: {
        createdAt: { lt: cutoff },
      },
    });
    return deleted.count;
  }

  /**
   * Lists IN_APP notifications for the authenticated owner, newest first, paginated.
   */
  async listMine(userId: number, query: QueryNotificationsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = {
      userId,
      channel: NotificationChannel.IN_APP,
    };

    const [total, items] = await Promise.all([
      this.prisma.notification.count({ where }),
      this.prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          templateKey: true,
          params: true,
          readAt: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Counts unread IN_APP notifications for the authenticated user.
   */
  async getUnreadCount(userId: number) {
    const unreadCount = await this.prisma.notification.count({
      where: {
        userId,
        channel: NotificationChannel.IN_APP,
        readAt: null,
      },
    });

    return { unreadCount };
  }

  /**
   * Marks a single IN_APP notification read for its owner only.
   */
  async markRead(userId: number, notificationId: number) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
      select: {
        id: true,
        userId: true,
        channel: true,
        templateKey: true,
        params: true,
        readAt: true,
        createdAt: true,
      },
    });

    if (!notification || notification.channel !== NotificationChannel.IN_APP) {
      throw new NotFoundException(
        `Notification with ID ${notificationId} not found.`,
      );
    }

    if (notification.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to update this notification.',
      );
    }

    if (notification.readAt !== null) {
      return {
        id: notification.id,
        templateKey: notification.templateKey,
        params: notification.params,
        readAt: notification.readAt,
        createdAt: notification.createdAt,
      };
    }

    return this.prisma.notification.update({
      where: { id: notification.id },
      data: { readAt: new Date() },
      select: {
        id: true,
        templateKey: true,
        params: true,
        readAt: true,
        createdAt: true,
      },
    });
  }

  /**
   * Marks all unread IN_APP notifications read for the authenticated user.
   */
  async markAllRead(userId: number) {
    const result = await this.prisma.notification.updateMany({
      where: {
        userId,
        channel: NotificationChannel.IN_APP,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    return { updatedCount: result.count };
  }
}
