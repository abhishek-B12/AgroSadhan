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
import { runNotificationsAndDemoBPart2 } from './06-notifications-and-demo-b';

export async function runNotificationsAndDemoA(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs } = shared;
    // -------------------------------------------------------------------------
    // Notifications and Delivery
    // -------------------------------------------------------------------------
    console.log('\n--- Notifications and Delivery ---');
    const ndSeed = Date.now();
    const ndTempUserIds: number[] = [];
    const ndTempSchemeIds: number[] = [];
    const ndTempAppIds: number[] = [];
    const ndTempProductIds: number[] = [];
    const ndTempCategoryIds: number[] = [];
    const ndTempInviteIds: number[] = [];
    const ndTempNotifIds: number[] = [];
    const ndTempDocFiles: string[] = [];

    const smsCalls: Array<{ to: string; text: string }> = [];
    const emailCalls: Array<{
      to: string;
      subject: string;
      text: string;
      from?: string;
    }> = [];
    let smsShouldFail = false;
    let smsFailureMessage = 'Gateway temporarily unreachable';

    const fakeSmsProvider: SmsProvider = {
      async send(to: string, text: string) {
        smsCalls.push({ to, text });
        if (smsShouldFail) {
          throw new Error(smsFailureMessage);
        }
      },
    };

    const fakeEmailProvider: EmailProvider = {
      async send(to: string, subject: string, text: string, from?: string) {
        emailCalls.push({ to, subject, text, from });
      },
    };

    const origProviders = notificationsService.setProviders({
      smsProvider: fakeSmsProvider,
      emailProvider: fakeEmailProvider,
    });
    const origEnv = {
      NODE_ENV: process.env.NODE_ENV,
      NOTIFY_SMS_DRIVER: process.env.NOTIFY_SMS_DRIVER,
      NOTIFY_EMAIL_DRIVER: process.env.NOTIFY_EMAIL_DRIVER,
      SPARROW_TOKEN: process.env.SPARROW_TOKEN,
      SPARROW_FROM: process.env.SPARROW_FROM,
    };
    const origFetch = global.fetch;

    try {
      const bmcWard3 =
        (await prisma.ward.findFirst({
          where: {
            municipalityId: bharatpurMunicipality!.id,
            wardNumber: 3,
          },
        })) ??
        (await prisma.ward.findFirst({
          where: {
            municipalityId: bharatpurMunicipality!.id,
            id: { not: bmcWard2!.id },
          },
        }));
      const unitPiece = await prisma.measurementUnit.findFirst({
        where: { code: 'PIECE' },
      });

      // Verify all SMS template signatures in both EN and NE
      const enSupportTemplates: Array<keyof typeof NOTIFICATION_TEMPLATES> = [
        'otp_phone_verification',
        'otp_password_reset',
        'password_changed',
        'account_verified',
        'account_rejected',
        'account_revoked',
        'ward_changed',
        'product_flagged',
        'product_unflagged',
      ];
      const enPortalTemplates: Array<keyof typeof NOTIFICATION_TEMPLATES> = [
        'claim_approved',
        'claim_rejected',
        'claim_cancelled',
      ];
      const signaturesValid =
        enSupportTemplates.every(
          (k) =>
            NOTIFICATION_TEMPLATES[k]({ code: '123456', lang: 'en' }).endsWith(
              '- AgroSadhan Support',
            ) &&
            NOTIFICATION_TEMPLATES[k]({ code: '123456', lang: 'ne' }).endsWith(
              '- AgroSadhan Support',
            ),
        ) &&
        enPortalTemplates.every(
          (k) =>
            NOTIFICATION_TEMPLATES[k]({
              schemeTitle: 'S',
              voucherCode: 'AG-SUB-2026-00001',
              lang: 'en',
            }).endsWith('- AgroSadhan Municipal Portal') &&
            NOTIFICATION_TEMPLATES[k]({
              schemeTitle: 'S',
              voucherCode: 'AG-SUB-2026-00001',
              lang: 'ne',
            }).endsWith('- AgroSadhan Municipal Portal'),
        );
      assert(
        signaturesValid,
        'Notifications and Delivery: bilingual EN/NE SMS templates end with exact AgroSadhan Support / Municipal Portal signatures',
      );

      // 1. Registration sends one OTP SMS ending with - AgroSadhan Support; params null; devOtpCode present in test mode
      const regPhone1 = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const callsBeforeReg1 = smsCalls.length;
      const ndFarmer1 = await authService.register({
        name: 'Notification Farmer One',
        email: `nd.farmer1.${ndSeed}@agrosadhan.com`,
        phone: regPhone1,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });
      const ndFarmer1Id = await requireUserIdByPhone(regPhone1);
      ndTempUserIds.push(ndFarmer1Id);
      await notificationsService.flush();

      const reg1SmsCalls = smsCalls.slice(callsBeforeReg1);
      const reg1NotifRows = await prisma.notification.findMany({
        where: { userId: ndFarmer1Id, templateKey: 'otp_phone_verification' },
      });
      const serializedRows1 = JSON.stringify(reg1NotifRows);
      assert(
        reg1SmsCalls.length === 1 &&
          reg1SmsCalls[0].to === regPhone1 &&
          reg1SmsCalls[0].text.includes(ndFarmer1.devOtpCode!) &&
          reg1SmsCalls[0].text.endsWith('- AgroSadhan Support') &&
          !!ndFarmer1.devOtpCode &&
          reg1NotifRows.length === 1 &&
          reg1NotifRows[0].status === NotificationStatus.SENT &&
          reg1NotifRows[0].params === null &&
          !serializedRows1.includes(ndFarmer1.devOtpCode!),
        'Notifications and Delivery: registration sends OTP SMS with Support signature, keeps devOtpCode, and persists params null',
      );

      // 2. Failing provider leaves registration successful and row FAILED with redacted short lastError
      const regPhone2 = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      smsShouldFail = true;
      smsFailureMessage = `Upstream error reaching ${regPhone2} with text ${'X'.repeat(300)}`;
      await authService.register({
        name: 'Notification Farmer Two',
        email: `nd.farmer2.${ndSeed}@agrosadhan.com`,
        phone: regPhone2,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });
      const ndFarmer2Id = await requireUserIdByPhone(regPhone2);
      ndTempUserIds.push(ndFarmer2Id);
      await notificationsService.flush();
      smsShouldFail = false;

      const reg2NotifRow = await prisma.notification.findFirst({
        where: { userId: ndFarmer2Id, templateKey: 'otp_phone_verification' },
      });
      assert(
        ndFarmer2Id > 0 &&
          !!reg2NotifRow &&
          reg2NotifRow.status === NotificationStatus.FAILED &&
          reg2NotifRow.attempts === 1 &&
          reg2NotifRow.params === null &&
          !!reg2NotifRow.lastError &&
          reg2NotifRow.lastError.length <= 255 &&
          !reg2NotifRow.lastError.includes(regPhone2),
        'Notifications and Delivery: failing provider leaves registration successful and saves FAILED row without phone number',
      );

      // Verify user phone for downstream claim/account checks
      await prisma.user.updateMany({
        where: { id: { in: [ndFarmer1Id, ndFarmer2Id] } },
        data: { isVerified: true, verificationStatus: VerificationStatus.VERIFIED },
      });

      // 3. Retry queue: re-sends FAILED non-secret row, stops at 3 attempts, never retries secret rows
      const retryDest = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const retryNonSecretRow = await prisma.notification.create({
        data: {
          userId: ndFarmer1Id,
          channel: NotificationChannel.SMS,
          templateKey: 'password_changed',
          params: { lang: 'en' },
          destination: retryDest,
          status: NotificationStatus.FAILED,
          attempts: 1,
          lastError: 'Temporary failure',
        },
      });
      ndTempNotifIds.push(retryNonSecretRow.id);

      const callsBeforeRetryFail = smsCalls.length;
      smsShouldFail = true;
      smsFailureMessage = 'Still down';
      await notificationsService.processRetryQueue(); // attempt 1 -> 2 (retries once, stays FAILED)
      await notificationsService.processRetryQueue(); // attempt 2 -> 3 (hits cap)
      await notificationsService.processRetryQueue(); // attempt 3 -> skipped (stops at 3)
      smsShouldFail = false;

      const afterMaxAttempts = await prisma.notification.findUnique({
        where: { id: retryNonSecretRow.id },
      });
      const secretReg2AfterRetry = await prisma.notification.findUnique({
        where: { id: reg2NotifRow!.id },
      });
      const retryCountForNonSecret = smsCalls
        .slice(callsBeforeRetryFail)
        .filter((c) => c.to === retryDest).length;
      const retryCountForSecret = smsCalls
        .slice(callsBeforeRetryFail)
        .filter((c) => c.to === regPhone2).length;

      // Also verify a fresh FAILED non-secret row succeeds on retry
      const retrySuccessDest = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const retrySuccessRow = await prisma.notification.create({
        data: {
          userId: ndFarmer1Id,
          channel: NotificationChannel.SMS,
          templateKey: 'password_changed',
          params: { lang: 'en' },
          destination: retrySuccessDest,
          status: NotificationStatus.FAILED,
          attempts: 1,
          lastError: 'Transient error',
        },
      });
      ndTempNotifIds.push(retrySuccessRow.id);
      await notificationsService.processRetryQueue();
      const afterSuccessRetry = await prisma.notification.findUnique({
        where: { id: retrySuccessRow.id },
      });

      assert(
        retryCountForNonSecret === 2 &&
          afterMaxAttempts?.attempts === 3 &&
          afterMaxAttempts?.status === NotificationStatus.FAILED &&
          retryCountForSecret === 0 &&
          secretReg2AfterRetry?.attempts === 1 &&
          afterSuccessRetry?.status === NotificationStatus.SENT &&
          afterSuccessRetry?.attempts === 2,
        'Notifications and Delivery: retry queue re-sends failed non-secret rows, stops at 3 attempts, and never retries secret rows',
      );

      // 4. Daily SMS cap: 11th SMS to same destination within 24h is SKIPPED
      const capPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const callsBeforeCap = smsCalls.length;
      for (let i = 0; i < 11; i++) {
        await notificationsService.notify({
          userId: ndFarmer1Id,
          channels: [NotificationChannel.SMS],
          templateKey: 'password_changed',
          params: { seq: i },
          destinations: { sms: capPhone },
          secret: false,
        });
      }
      await notificationsService.flush();
      const capRows = await prisma.notification.findMany({
        where: { destination: capPhone, channel: NotificationChannel.SMS },
        orderBy: { id: 'asc' },
      });
      capRows.forEach((r) => ndTempNotifIds.push(r.id));
      const sentCapCalls = smsCalls
        .slice(callsBeforeCap)
        .filter((c) => c.to === capPhone).length;
      assert(
        sentCapCalls === 10 &&
          capRows.length === 11 &&
          capRows.slice(0, 10).every((r) => r.status === NotificationStatus.SENT) &&
          capRows[10].status === NotificationStatus.SKIPPED &&
          capRows[10].lastError === 'Daily SMS cap reached',
        'Notifications and Delivery: 11th SMS to one phone within 24h is marked SKIPPED with Daily SMS cap reached',
      );

      // 5. Claim approval (voucher code + municipal signature) & rejection (SMS omits reason, IN_APP keeps reason)
      const ndCat = await prisma.category.create({
        data: {
          name: `Notif Irrigation ${ndSeed}`,
          slug: `notif-irrigation-${ndSeed}`,
          description: 'Category for notification delivery tests',
        },
      });
      ndTempCategoryIds.push(ndCat.id);

      const futureDeadline = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);
      const ndWard2Scheme = await prisma.subsidyScheme.create({
        data: {
          title: `Ward 2 Solar Grant ${ndSeed}`,
          description: 'Ward 2 high percentage grant',
          municipalityId: bharatpurMunicipality!.id,
          wardId: bmcWard2!.id,
          categoryId: ndCat.id,
          unitId: unitPiece!.id,
          subsidyPercentage: 60,
          maxAmount: 5000,
          standardPrice: 5000,
          totalQuota: 10,
          remainingQuota: 10,
          perFarmerLimit: 5,
          fiscalYear: '2081/82',
          deadline: futureDeadline,
          status: SchemeStatus.ACTIVE,
          officerId: officerUser!.id,
        },
      });
      ndTempSchemeIds.push(ndWard2Scheme.id);

      const ndMuniWideScheme = await prisma.subsidyScheme.create({
        data: {
          title: `Municipality Solar Grant ${ndSeed}`,
          description: 'Whole municipality 30% grant',
          municipalityId: bharatpurMunicipality!.id,
          wardId: null,
          categoryId: ndCat.id,
          unitId: unitPiece!.id,
          subsidyPercentage: 30,
          maxAmount: 5000,
          standardPrice: 5000,
          totalQuota: 10,
          remainingQuota: 10,
          perFarmerLimit: 5,
          fiscalYear: '2081/82',
          deadline: futureDeadline,
          status: SchemeStatus.ACTIVE,
          officerId: officerUser!.id,
        },
      });
      ndTempSchemeIds.push(ndMuniWideScheme.id);

      const approveClaim = await prisma.subsidyApplication.create({
        data: {
          schemeId: ndWard2Scheme.id,
          farmerId: ndFarmer1Id,
          requestedUnits: 1,
          citizenshipDoc: 'nd_cit1.pdf',
          landCertificateDoc: 'nd_land1.pdf',
          landArea: '1 Kattha',
          status: ApplicationStatus.PENDING,
        },
      });
      ndTempAppIds.push(approveClaim.id);

      const rejectClaim = await prisma.subsidyApplication.create({
        data: {
          schemeId: ndWard2Scheme.id,
          farmerId: ndFarmer1Id,
          requestedUnits: 1,
          citizenshipDoc: 'nd_cit2.pdf',
          landCertificateDoc: 'nd_land2.pdf',
          landArea: '1 Kattha',
          status: ApplicationStatus.PENDING,
        },
      });
      ndTempAppIds.push(rejectClaim.id);

      const claimSecretReason = 'Secret parcel boundary mismatch 991';
      const callsBeforeClaim = smsCalls.length;
      await subsidiesService.reviewApplication(officerUser!.id, approveClaim.id, {
        status: ApplicationStatus.APPROVED,
      });
      await subsidiesService.reviewApplication(officerUser!.id, rejectClaim.id, {
        status: ApplicationStatus.REJECTED,
        rejectionReason: claimSecretReason,
      });
      await notificationsService.flush();

      const expectedVoucher = `AG-SUB-${new Date(approveClaim.appliedDate).getFullYear()}-${String(approveClaim.id).padStart(5, '0')}`;
      const claimSmsList = smsCalls.slice(callsBeforeClaim);
      const approveSms = claimSmsList.find((c) => c.text.includes(expectedVoucher));
      const rejectSms = claimSmsList.find((c) => c.text.includes('REJECTED'));
      const claimInAppReject = await prisma.notification.findFirst({
        where: {
          userId: ndFarmer1Id,
          channel: NotificationChannel.IN_APP,
          templateKey: 'claim_rejected',
        },
        orderBy: { id: 'desc' },
      });

      assert(
        !!approveSms &&
          approveSms.to === regPhone1 &&
          approveSms.text.includes(expectedVoucher) &&
          approveSms.text.endsWith('- AgroSadhan Municipal Portal') &&
          !!rejectSms &&
          rejectSms.to === regPhone1 &&
          !rejectSms.text.includes(claimSecretReason) &&
          rejectSms.text.endsWith('- AgroSadhan Municipal Portal') &&
          !!claimInAppReject &&
          (claimInAppReject.params as any)?.reason === claimSecretReason,
        'Notifications and Delivery: approved claim SMS carries voucher code & municipal signature; rejected claim omits reason from SMS and keeps it IN_APP',
      );

      await runNotificationsAndDemoBPart2(ctx, {
        ndSeed, ndTempUserIds, ndTempAppIds, ndTempProductIds, ndTempInviteIds, ndTempNotifIds, ndTempDocFiles, smsCalls, emailCalls, origProviders, origEnv, origFetch, bmcWard3, unitPiece, regPhone1, ndFarmer1Id, regPhone2, ndFarmer2Id, ndCat, ndWard2Scheme,
        setSmsFailState: (v: boolean) => { smsShouldFail = v; },
      });
    } finally {
      await notificationsService.flush();
      process.env.NODE_ENV = origEnv.NODE_ENV;
      if (origEnv.NOTIFY_SMS_DRIVER === undefined) {
        delete process.env.NOTIFY_SMS_DRIVER;
      } else {
        process.env.NOTIFY_SMS_DRIVER = origEnv.NOTIFY_SMS_DRIVER;
      }
      if (origEnv.NOTIFY_EMAIL_DRIVER === undefined) {
        delete process.env.NOTIFY_EMAIL_DRIVER;
      } else {
        process.env.NOTIFY_EMAIL_DRIVER = origEnv.NOTIFY_EMAIL_DRIVER;
      }
      if (origEnv.SPARROW_TOKEN === undefined) {
        delete process.env.SPARROW_TOKEN;
      } else {
        process.env.SPARROW_TOKEN = origEnv.SPARROW_TOKEN;
      }
      if (origEnv.SPARROW_FROM === undefined) {
        delete process.env.SPARROW_FROM;
      } else {
        process.env.SPARROW_FROM = origEnv.SPARROW_FROM;
      }
      global.fetch = origFetch;
      notificationsService.setProviders(origProviders);

      for (const fileName of ndTempDocFiles) {
        fs.rmSync(path.resolve(process.cwd(), 'storage', 'documents', fileName), {
          force: true,
        });
      }
      if (ndTempNotifIds.length > 0) {
        await prisma.notification.deleteMany({
          where: { id: { in: ndTempNotifIds } },
        });
      }
      if (ndTempAppIds.length > 0) {
        await prisma.subsidyApplication.deleteMany({
          where: { id: { in: ndTempAppIds } },
        });
      }
      if (ndTempSchemeIds.length > 0) {
        await prisma.subsidyScheme.deleteMany({
          where: { id: { in: ndTempSchemeIds } },
        });
      }
      if (ndTempProductIds.length > 0) {
        await prisma.product.deleteMany({
          where: { id: { in: ndTempProductIds } },
        });
      }
      if (ndTempCategoryIds.length > 0) {
        await prisma.category.deleteMany({
          where: { id: { in: ndTempCategoryIds } },
        });
      }
      if (ndTempInviteIds.length > 0) {
        await prisma.officerInvite.deleteMany({
          where: { id: { in: ndTempInviteIds } },
        });
      }
      if (ndTempUserIds.length > 0) {
        await prisma.notification.deleteMany({
          where: { userId: { in: ndTempUserIds } },
        });
        await prisma.user.deleteMany({
          where: { id: { in: ndTempUserIds } },
        });
      }
    }
}
