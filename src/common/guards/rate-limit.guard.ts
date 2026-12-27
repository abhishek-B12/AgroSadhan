import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  OnModuleDestroy,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RATE_LIMIT_KEY, RateLimitOptions } from '../decorators/rate-limit.decorator';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

let cleanupTimer: NodeJS.Timeout | null = null;

function hashIdentity(rawKey: string): string {
  return createHash('sha256').update(rawKey).digest('hex');
}

@Injectable()
export class RateLimitGuard implements CanActivate, OnModuleDestroy {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {
    if (!cleanupTimer) {
      cleanupTimer = setInterval(() => {
        const cutoff = new Date(Date.now() - ONE_DAY_MS);
        void this.prisma.rateLimitHit
          .deleteMany({
            where: { createdAt: { lt: cutoff } },
          })
          .catch(() => undefined);
      }, CLEANUP_INTERVAL_MS);
      cleanupTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (cleanupTimer) {
      clearInterval(cleanupTimer);
      cleanupTimer = null;
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!options) {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();

    const bucket = `${request.method}:${request.route?.path || request.path || context.getHandler().name}`.slice(0, 80);
    const clientAddress = typeof request.ip === 'string' && request.ip.trim() !== ''
      ? request.ip.trim()
      : 'unknown';

    const checks: Array<{ identity: string; limit: number }> = [];

    const body = request.body || {};
    const rawTarget = body.identifier ?? body.phone ?? body.email;
    if (typeof rawTarget === 'string' && rawTarget.trim() !== '') {
      const normalizedTarget = rawTarget.trim().toLowerCase();
      checks.push({
        identity: hashIdentity(`pair:${normalizedTarget}|${clientAddress}`),
        limit: options.limit,
      });
    } else if (request.user?.id !== undefined) {
      checks.push({
        identity: hashIdentity(`user:${request.user.id}`),
        limit: options.limit,
      });
    }

    checks.push({
      identity: hashIdentity(`ip:${clientAddress}`),
      limit: options.limit * 3,
    });

    const nowMs = Date.now();
    const windowMs = options.windowSeconds * 1000;
    const windowStart = new Date(nowMs - windowMs);

    const counts = await Promise.all(
      checks.map((check) =>
        this.prisma.rateLimitHit.count({
          where: {
            bucket,
            identity: check.identity,
            createdAt: { gt: windowStart },
          },
        }),
      ),
    );

    let maxRetryAfterSeconds = 0;
    for (let i = 0; i < checks.length; i++) {
      if (counts[i] >= checks[i].limit) {
        const oldest = await this.prisma.rateLimitHit.findFirst({
          where: {
            bucket,
            identity: checks[i].identity,
            createdAt: { gt: windowStart },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: { createdAt: true },
        });
        const retryAfterMs = oldest
          ? oldest.createdAt.getTime() + windowMs - nowMs
          : windowMs;
        const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
        maxRetryAfterSeconds = Math.max(maxRetryAfterSeconds, retryAfterSeconds);
      }
    }

    if (maxRetryAfterSeconds > 0) {
      response.setHeader('Retry-After', String(maxRetryAfterSeconds));
      throw new HttpException('Too many requests. Try again later', HttpStatus.TOO_MANY_REQUESTS);
    }

    await this.prisma.rateLimitHit.createMany({
      data: checks.map((check) => ({
        bucket,
        identity: check.identity,
      })),
    });

    return true;
  }
}
