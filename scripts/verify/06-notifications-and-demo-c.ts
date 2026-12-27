import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module';
import { ValidationPipe, INestApplication, ConflictException, ForbiddenException, BadRequestException, HttpException, NotFoundException, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AllExceptionsFilter } from '../../src/common/filters/http-exception.filter';
import { RateLimitGuard } from '../../src/common/guards/rate-limit.guard';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import { RateLimit } from '../../src/common/decorators/rate-limit.decorator';
import { GeoService } from '../../src/geo/geo.service';
import { OfficersService } from '../../src/officers/officers.service';
import { OfficerInvitesController } from '../../src/officers/officer-invites.controller';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { validationExceptionFactory, CITIZENSHIP_REGEX } from '../../src/common/validators/rules';
import { AuthService } from '../../src/auth/auth.service';
import { RegisterDto } from '../../src/auth/dto/register.dto';
import { LoginDto } from '../../src/auth/dto/login.dto';
import { RequestOtpDto } from '../../src/auth/dto/request-otp.dto';
import { VerifyOtpDto } from '../../src/auth/dto/verify-otp.dto';
import { ResetPasswordDto } from '../../src/auth/dto/reset-password.dto';
import { getJwtSecret } from '../../src/auth/jwt-secret';
import { UsersService } from '../../src/users/users.service';
import { DocumentsService } from '../../src/users/documents.service';
import { UpdateProfileDto } from '../../src/users/dto/update-profile.dto';
import { ReviewVerificationDto } from '../../src/users/dto/review-verification.dto';
import { RevokeVerificationDto } from '../../src/users/dto/revoke-verification.dto';
import { VendorsService } from '../../src/vendors/vendors.service';
import { ProductsService } from '../../src/products/products.service';
import { ProductImagesService } from '../../src/products/product-images.service';
import { ProductsController } from '../../src/products/products.controller';
import { AdminProductsController } from '../../src/products/admin-products.controller';
import { CreateProductDto } from '../../src/products/dto/create-product.dto';
import { QueryProductsDto } from '../../src/products/dto/query-products.dto';
import { QuerySubsidyEstimatesDto } from '../../src/products/dto/query-subsidy-estimates.dto';
import { CategoriesService } from '../../src/categories/categories.service';
import { AdminCategoriesController } from '../../src/categories/categories.controller';
import { SubsidiesService } from '../../src/subsidies/subsidies.service';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { NotificationsController } from '../../src/notifications/notifications.controller';
import { DemoOutboxService } from '../../src/notifications/demo-outbox.service';
import { SmsProvider } from '../../src/notifications/sms-provider';
import { EmailProvider } from '../../src/notifications/email-provider';
import { SparrowSmsProvider } from '../../src/notifications/providers/sparrow-sms.provider';
import { NOTIFICATION_TEMPLATES } from '../../src/notifications/templates';
import { ApplicationStatus, DocumentType, NotificationChannel, NotificationStatus, Prisma, Role, SchemeStatus, VerificationStatus } from '@prisma/client';
import * as fs from 'fs';
import * as http from 'node:http';
import * as path from 'path';
import type { VerifyContext } from './context';


export async function runNotificationsAndDemoC(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs } = shared;
    // -------------------------------------------------------------------------
    // Detached Delivery
    // -------------------------------------------------------------------------
    console.log('\n--- Detached Delivery ---');
    const ddSeed = Date.now();
    const ddTempUserIds: number[] = [];
    const ddSavedProviders = notificationsService.setProviders({
      smsProvider: {
        async send() {
          await new Promise<void>((resolve) => setTimeout(resolve, 3_000));
        },
      },
      emailProvider: {
        async send() {},
      },
    });
    let releaseHangingShutdown: (() => void) | null = null;

    try {
      // 1 & 2. Registration and requestOtp return < 1s under a 3s provider, then flush() marks SENT
      const ddPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const regStart = performance.now();
      const ddReg = await authService.register({
        name: 'Detached Delivery Farmer',
        email: `dd.farmer.${ddSeed}@agrosadhan.com`,
        phone: ddPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });
      const regElapsedMs = performance.now() - regStart;
      const ddRegUserId = await requireUserIdByPhone(ddPhone);
      ddTempUserIds.push(ddRegUserId);

      const pendingRegRow = await prisma.notification.findFirst({
        where: { userId: ddRegUserId, templateKey: 'otp_phone_verification' },
        orderBy: { id: 'desc' },
      });

      const otpStart = performance.now();
      const ddOtpRes = await authService.requestOtp({ phone: ddPhone });
      const otpElapsedMs = performance.now() - otpStart;

      const pendingOtpRow = await prisma.notification.findFirst({
        where: { userId: ddRegUserId, templateKey: 'otp_phone_verification' },
        orderBy: { id: 'desc' },
      });

      assert(
        regElapsedMs < 1_000 &&
          otpElapsedMs < 1_000 &&
          otpElapsedMs >= 290 &&
          !!ddReg.devOtpCode &&
          !!ddOtpRes.devOtpCode &&
          pendingRegRow?.status === NotificationStatus.PENDING &&
          pendingOtpRow?.status === NotificationStatus.PENDING,
        `Detached Delivery: register (${Math.round(regElapsedMs)}ms) and requestOtp (${Math.round(otpElapsedMs)}ms) return under 1s while 3s provider is pending`,
      );

      await notificationsService.flush();

      const flushedRows = await prisma.notification.findMany({
        where: { userId: ddRegUserId, templateKey: 'otp_phone_verification' },
        orderBy: { id: 'asc' },
      });
      assert(
        flushedRows.length === 2 &&
          flushedRows.every((r) => r.status === NotificationStatus.SENT),
        'Detached Delivery: await notificationsService.flush() completes detached sends and marks rows SENT',
      );

      // 3. Call requestOtp 5 times for a known phone and 5 times for an unknown phone -> averages < 600ms and differ < 150ms
      const ddKnownPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const ddUnknownPhone = `98000${String(ddSeed).slice(-5)}`;
      await authService.register({
        name: 'Detached Timing User',
        email: `dd.timing.${ddSeed}@agrosadhan.com`,
        phone: ddKnownPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });
      const ddKnownUserId = await requireUserIdByPhone(ddKnownPhone);
      ddTempUserIds.push(ddKnownUserId);
      await notificationsService.flush();

      const knownTimings: number[] = [];
      const unknownTimings: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await authService.requestOtp({ phone: ddKnownPhone });
        knownTimings.push(performance.now() - t0);
      }
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await authService.requestOtp({ phone: ddUnknownPhone });
        unknownTimings.push(performance.now() - t0);
      }
      await notificationsService.flush();

      const knownAvgMs =
        knownTimings.reduce((acc, v) => acc + v, 0) / knownTimings.length;
      const unknownAvgMs =
        unknownTimings.reduce((acc, v) => acc + v, 0) / unknownTimings.length;
      const diffMs = Math.abs(knownAvgMs - unknownAvgMs);

      assert(
        knownAvgMs < 600 && unknownAvgMs < 600 && diffMs < 150,
        `Detached Delivery: 5x requestOtp known avg (${knownAvgMs.toFixed(1)}ms) and unknown avg (${unknownAvgMs.toFixed(1)}ms) stay < 600ms and differ by ${diffMs.toFixed(1)}ms (< 150ms)`,
      );

      // 4. Throwing provider never alters request result and leaves row FAILED
      notificationsService.setProviders({
        smsProvider: {
          async send() {
            throw new Error(`Simulated hard crash for ${ddKnownPhone}`);
          },
        },
      });
      const ddFailPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const ddFailReg = await authService.register({
        name: 'Detached Throw User',
        email: `dd.throw.${ddSeed}@agrosadhan.com`,
        phone: ddFailPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });
      const ddFailUserId = await requireUserIdByPhone(ddFailPhone);
      ddTempUserIds.push(ddFailUserId);
      const ddFailOtpRes = await authService.requestOtp({ phone: ddFailPhone });
      await notificationsService.flush();

      const ddFailRows = await prisma.notification.findMany({
        where: { userId: ddFailUserId, templateKey: 'otp_phone_verification' },
        orderBy: { id: 'asc' },
      });
      assert(
        ddFailUserId > 0 &&
          !!ddFailReg.devOtpCode &&
          !!ddFailOtpRes.devOtpCode &&
          ddFailRows.length === 2 &&
          ddFailRows.every((r) => r.status === NotificationStatus.FAILED),
        'Detached Delivery: throwing provider does not change request result and marks rows FAILED after flush()',
      );

      // 5. onApplicationShutdown caps pending flush wait at <= 5 seconds
      notificationsService.setProviders({
        smsProvider: {
          send() {
            return new Promise<void>((resolve) => {
              releaseHangingShutdown = resolve;
            });
          },
        },
      });
      await notificationsService.notify({
        userId: ddFailUserId,
        channels: [NotificationChannel.SMS],
        templateKey: 'password_changed',
        params: { lang: 'en' },
        destinations: { sms: ddFailPhone },
        secret: false,
      });
      const shutdownStart = performance.now();
      await notificationsService.onApplicationShutdown();
      const shutdownElapsedMs = performance.now() - shutdownStart;
      if (releaseHangingShutdown) {
        releaseHangingShutdown();
        releaseHangingShutdown = null;
      }
      await notificationsService.flush();

      assert(
        shutdownElapsedMs >= 4_800 && shutdownElapsedMs <= 5_600,
        `Detached Delivery: onApplicationShutdown awaits flush for at most 5s (${Math.round(shutdownElapsedMs)}ms)`,
      );
    } finally {
      if (releaseHangingShutdown) {
        releaseHangingShutdown();
      }
      await notificationsService.flush();
      notificationsService.setProviders(ddSavedProviders);
      if (ddTempUserIds.length > 0) {
        await prisma.notification.deleteMany({
          where: { userId: { in: ddTempUserIds } },
        });
        await prisma.user.deleteMany({
          where: { id: { in: ddTempUserIds } },
        });
      }
    }

    // -------------------------------------------------------------------------
    // Shutdown and Stuck Rows
    // -------------------------------------------------------------------------
    console.log('\n--- Shutdown and Stuck Rows ---');
    const srSeed = Date.now();
    const srTempNotifIds: number[] = [];
    const srSmsCalls: Array<{ to: string; text: string }> = [];
    const srSavedProviders = notificationsService.setProviders({
      smsProvider: {
        async send(to: string, text: string) {
          srSmsCalls.push({ to, text });
        },
      },
      emailProvider: {
        async send() {},
      },
    });

    try {
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
      const oneMinAgo = new Date(Date.now() - 60 * 1000);
      const srNonSecretPhone = `98${String(srSeed).slice(-8)}`;
      const srSecretPhone = `98${String(srSeed + 1).slice(-8)}`;
      const srFreshPhone = `98${String(srSeed + 2).slice(-8)}`;

      const srStuckNonSecret = await prisma.notification.create({
        data: {
          channel: NotificationChannel.SMS,
          templateKey: 'password_changed',
          params: { lang: 'en' },
          destination: srNonSecretPhone,
          status: NotificationStatus.PENDING,
          attempts: 0,
          createdAt: tenMinsAgo,
        },
      });
      srTempNotifIds.push(srStuckNonSecret.id);

      const srStuckSecret = await prisma.notification.create({
        data: {
          channel: NotificationChannel.SMS,
          templateKey: 'otp_phone_verification',
          params: Prisma.DbNull,
          destination: srSecretPhone,
          status: NotificationStatus.PENDING,
          attempts: 0,
          createdAt: tenMinsAgo,
        },
      });
      srTempNotifIds.push(srStuckSecret.id);

      const srFreshPending = await prisma.notification.create({
        data: {
          channel: NotificationChannel.SMS,
          templateKey: 'password_changed',
          params: { lang: 'en' },
          destination: srFreshPhone,
          status: NotificationStatus.PENDING,
          attempts: 0,
          createdAt: oneMinAgo,
        },
      });
      srTempNotifIds.push(srFreshPending.id);

      await notificationsService.processRetryQueue();

      const [afterNonSecret, afterSecret, afterFresh] = await Promise.all([
        prisma.notification.findUnique({ where: { id: srStuckNonSecret.id } }),
        prisma.notification.findUnique({ where: { id: srStuckSecret.id } }),
        prisma.notification.findUnique({ where: { id: srFreshPending.id } }),
      ]);

      const nonSecretCalls = srSmsCalls.filter((c) => c.to === srNonSecretPhone);
      const secretCalls = srSmsCalls.filter((c) => c.to === srSecretPhone);
      const freshCalls = srSmsCalls.filter((c) => c.to === srFreshPhone);

      assert(
        afterNonSecret?.status === NotificationStatus.SENT &&
          afterNonSecret?.attempts === 1 &&
          nonSecretCalls.length === 1 &&
          afterSecret?.status === NotificationStatus.FAILED &&
          afterSecret?.lastError === 'Delivery interrupted' &&
          afterSecret?.attempts === 0 &&
          secretCalls.length === 0 &&
          afterFresh?.status === NotificationStatus.PENDING &&
          freshCalls.length === 0,
        'Shutdown and Stuck Rows: processRetryQueue retries 10m PENDING non-secret row to SENT, marks 10m PENDING secret row FAILED ("Delivery interrupted") without provider call, and skips <5m PENDING row',
      );
    } finally {
      notificationsService.setProviders(srSavedProviders);
      if (srTempNotifIds.length > 0) {
        await prisma.notification.deleteMany({
          where: { id: { in: srTempNotifIds } },
        });
      }
    }

}
