import { Global, Logger, Module, OnModuleInit } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { SMS_PROVIDER } from './sms-provider';
import { EMAIL_PROVIDER } from './email-provider';
import { LogSmsProvider } from './providers/log-sms.provider';
import { SparrowSmsProvider } from './providers/sparrow-sms.provider';
import { LogEmailProvider } from './providers/log-email.provider';
import { SmtpEmailProvider } from './providers/smtp-email.provider';
import {
  NotificationsService,
  resolveNotificationDrivers,
} from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { DemoOutboxService } from './demo-outbox.service';
import { DemoController, DemoModeGuard } from './demo.controller';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [NotificationsController, DemoController],
  providers: [
    DemoOutboxService,
    DemoModeGuard,
    LogSmsProvider,
    SparrowSmsProvider,
    LogEmailProvider,
    SmtpEmailProvider,
    {
      provide: SMS_PROVIDER,
      inject: [LogSmsProvider, SparrowSmsProvider],
      useFactory: (
        logSmsProvider: LogSmsProvider,
        sparrowSmsProvider: SparrowSmsProvider,
      ) => {
        const { smsDriver } = resolveNotificationDrivers();
        return smsDriver === 'sparrow' ? sparrowSmsProvider : logSmsProvider;
      },
    },
    {
      provide: EMAIL_PROVIDER,
      inject: [LogEmailProvider, SmtpEmailProvider],
      useFactory: (
        logEmailProvider: LogEmailProvider,
        smtpEmailProvider: SmtpEmailProvider,
      ) => {
        const { emailDriver } = resolveNotificationDrivers();
        return emailDriver === 'smtp' ? smtpEmailProvider : logEmailProvider;
      },
    },
    NotificationsService,
  ],
  exports: [
    NotificationsService,
    DemoOutboxService,
    SMS_PROVIDER,
    EMAIL_PROVIDER,
  ],
})
export class NotificationsModule implements OnModuleInit {
  private readonly logger = new Logger(NotificationsModule.name);

  onModuleInit(): void {
    if (process.env.DEMO_MODE === '1') {
      this.logger.warn(
        'Demo mode is on (DEMO_MODE=1): simulated log drivers are allowed and OTP messages are readable through the API at GET /api/v1/demo/outbox',
      );
    }
  }
}
