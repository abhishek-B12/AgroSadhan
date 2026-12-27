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


export async function runNotificationsAndDemoD(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs } = shared;
    // -------------------------------------------------------------------------
    // Demo Mode and Silent Registration
    // -------------------------------------------------------------------------
    console.log('\n--- Demo Mode and Silent Registration ---');
    const dmSeed = Date.now();
    const dmOrigEnv = {
      DEMO_MODE: process.env.DEMO_MODE,
      NODE_ENV: process.env.NODE_ENV,
      NOTIFY_SMS_DRIVER: process.env.NOTIFY_SMS_DRIVER,
      NOTIFY_EMAIL_DRIVER: process.env.NOTIFY_EMAIL_DRIVER,
    };
    const dmTempUserPhones: string[] = [];
    const expressInstance = app.getHttpAdapter().getInstance();
    const demoHttpServer = http.createServer(expressInstance);
    await new Promise<void>((resolve) =>
      demoHttpServer.listen(0, '127.0.0.1', () => resolve()),
    );
    const demoAddr = demoHttpServer.address() as { port: number };
    const demoBaseUrl = `http://127.0.0.1:${demoAddr.port}`;

    try {
      demoOutboxService.clear();

      // 1. With DEMO_MODE=1, outbox returns OTP text for fresh phone and [] for another; unset returns 404
      process.env.DEMO_MODE = '1';
      process.env.NODE_ENV = 'test';
      const dmFreshPhone1 = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const dmOtherPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      dmTempUserPhones.push(dmFreshPhone1);

      const dmReg1 = await authService.register({
        name: 'Demo Outbox Farmer',
        email: `dm.outbox.${dmSeed}@agrosadhan.com`,
        phone: dmFreshPhone1,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });
      await notificationsService.flush();

      const outboxHitRes = await fetch(
        `${demoBaseUrl}/demo/outbox?phone=${encodeURIComponent(dmFreshPhone1)}`,
      );
      const outboxHitJson: any = await outboxHitRes.json();
      const outboxMissRes = await fetch(
        `${demoBaseUrl}/demo/outbox?phone=${encodeURIComponent(dmOtherPhone)}`,
      );
      const outboxMissJson: any = await outboxMissRes.json();

      const hitItems = Array.isArray(outboxHitJson?.data)
        ? outboxHitJson.data
        : outboxHitJson;
      const missItems = Array.isArray(outboxMissJson?.data)
        ? outboxMissJson.data
        : outboxMissJson;

      delete process.env.DEMO_MODE;
      const unsetWithPhoneRes = await fetch(
        `${demoBaseUrl}/demo/outbox?phone=${encodeURIComponent(dmFreshPhone1)}`,
      );
      const unsetBareRes = await fetch(`${demoBaseUrl}/demo/outbox`);

      assert(
        outboxHitRes.status === 200 &&
          outboxHitRes.headers.get('x-agrosadhan-demo') === 'simulated' &&
          Array.isArray(hitItems) &&
          hitItems.length === 1 &&
          hitItems[0].templateKey === 'otp_phone_verification' &&
          typeof dmReg1.devOtpCode === 'string' &&
          hitItems[0].text.includes(dmReg1.devOtpCode) &&
          outboxMissRes.status === 200 &&
          outboxMissRes.headers.get('x-agrosadhan-demo') === 'simulated' &&
          Array.isArray(missItems) &&
          missItems.length === 0 &&
          unsetWithPhoneRes.status === 404 &&
          unsetBareRes.status === 404,
        'Demo Mode and Silent Registration: DEMO_MODE=1 serves simulated OTP outbox with X-AgroSadhan-Demo header and 404 when unset',
      );

      // 2. Production guard accepts log drivers with DEMO_MODE=1 and rejects without it
      process.env.NODE_ENV = 'production';
      process.env.NOTIFY_SMS_DRIVER = 'log';
      process.env.NOTIFY_EMAIL_DRIVER = 'log';
      delete process.env.DEMO_MODE;

      let prodGuardBlocked = false;
      try {
        notificationsService.assertProductionDrivers();
      } catch (e: any) {
        if (
          e instanceof Error &&
          e.message === 'Production needs real SMS and email drivers'
        ) {
          prodGuardBlocked = true;
        }
      }

      process.env.DEMO_MODE = '1';
      const demoProdDrivers = notificationsService.assertProductionDrivers();
      assert(
        prodGuardBlocked &&
          demoProdDrivers.smsDriver === 'log' &&
          demoProdDrivers.emailDriver === 'log',
        'Demo Mode and Silent Registration: production guard blocks log drivers without DEMO_MODE=1 and allows them with DEMO_MODE=1',
      );

      // 3. Duplicate phone, duplicate email, duplicate PAN match fresh registration in keys/message; only duplicate phone sends registration_attempt
      process.env.NODE_ENV = 'development';
      process.env.DEMO_MODE = '1';
      demoOutboxService.clear();

      const dmFarmerEmail = `dm.silent.farmer.${dmSeed}@agrosadhan.com`;
      const dmFarmerPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      dmTempUserPhones.push(dmFarmerPhone);
      const freshFarmerRes = await authService.register({
        name: 'Silent Farmer One',
        email: dmFarmerEmail,
        phone: dmFarmerPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });

      const dmVendorEmail = `dm.silent.vendor.${dmSeed}@agrosadhan.com`;
      const dmVendorPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const dmVendorPan = `${Math.floor(100000000 + Math.random() * 900000000)}`;
      dmTempUserPhones.push(dmVendorPhone);
      const freshVendorRes = await authService.register({
        name: 'Silent Vendor One',
        email: dmVendorEmail,
        phone: dmVendorPhone,
        password: 'Password123',
        role: Role.VENDOR,
        wardId: bmcWard2!.id,
        businessName: `Silent Agro Suppliers ${dmSeed}`,
        panNumber: dmVendorPan,
        shopAddress: 'Bharatpur-2, Chitwan',
      });
      await notificationsService.flush();

      demoOutboxService.clear();
      const dupAltEmail1 = `dm.dup.phone.${dmSeed}@agrosadhan.com`;
      const dupPhoneRes = await authService.register({
        name: 'Silent Dup Phone',
        email: dupAltEmail1,
        phone: dmFarmerPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });

      const dupUnusedPhone1 = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const dupEmailRes = await authService.register({
        name: 'Silent Dup Email',
        email: `  ${dmFarmerEmail.toUpperCase()}  `,
        phone: dupUnusedPhone1,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });

      const dupAltEmail2 = `dm.dup.pan.${dmSeed}@agrosadhan.com`;
      const dupUnusedPhone2 = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const dupPanRes = await authService.register({
        name: 'Silent Dup PAN',
        email: dupAltEmail2,
        phone: dupUnusedPhone2,
        password: 'Password123',
        role: Role.VENDOR,
        wardId: bmcWard2!.id,
        businessName: `Other Suppliers ${dmSeed}`,
        panNumber: dmVendorPan,
        shopAddress: 'Bharatpur-2, Chitwan',
      });
      await notificationsService.flush();

      const freshKeys = Object.keys(freshFarmerRes).sort();
      const dupPhoneKeys = Object.keys(dupPhoneRes).sort();
      const dupEmailKeys = Object.keys(dupEmailRes).sort();
      const dupPanKeys = Object.keys(dupPanRes).sort();

      const dupPhoneOwnerMsgs = demoOutboxService.get(dmFarmerPhone);
      const dupEmailMsgs = demoOutboxService.get(dupUnusedPhone1);
      const dupVendorOwnerMsgs = demoOutboxService.get(dmVendorPhone);
      const dupPanCallerMsgs = demoOutboxService.get(dupUnusedPhone2);

      const phantomUsersCount = await prisma.user.count({
        where: {
          OR: [
            { email: { in: [dupAltEmail1, dupAltEmail2] } },
            { phone: { in: [dupUnusedPhone1, dupUnusedPhone2] } },
          ],
        },
      });

      assert(
        !('userId' in freshFarmerRes) &&
          !('userId' in dupPhoneRes) &&
          !('userId' in dupEmailRes) &&
          !('userId' in dupPanRes) &&
          JSON.stringify(freshKeys) === JSON.stringify(dupPhoneKeys) &&
          JSON.stringify(freshKeys) === JSON.stringify(dupEmailKeys) &&
          JSON.stringify(Object.keys(freshVendorRes).sort()) ===
            JSON.stringify(dupPanKeys) &&
          dupPhoneRes.message === freshFarmerRes.message &&
          dupEmailRes.message === freshFarmerRes.message &&
          dupPanRes.message === freshVendorRes.message &&
          dupPhoneRes.phone === dmFarmerPhone &&
          dupEmailRes.phone === dupUnusedPhone1 &&
          dupPanRes.phone === dupUnusedPhone2 &&
          dupPhoneRes.verificationRequired === true &&
          dupPhoneOwnerMsgs.length === 1 &&
          dupPhoneOwnerMsgs[0].templateKey === 'registration_attempt' &&
          dupPhoneOwnerMsgs[0].text ===
            'Someone tried to register with your number. If this was you, log in or reset your password. - AgroSadhan Support' &&
          dupEmailMsgs.length === 0 &&
          dupVendorOwnerMsgs.length === 0 &&
          dupPanCallerMsgs.length === 0 &&
          phantomUsersCount === 0,
        'Demo Mode and Silent Registration: duplicate phone/email/PAN return equal non-enumerating bodies with no userId and only duplicate phone notifies owner',
      );

      // 4. Register timing for new vs duplicate cases differs < 150ms on average over 5 runs
      const newRegTimings: number[] = [];
      const dupRegTimings: number[] = [];
      for (let i = 0; i < 5; i++) {
        const freshBatchPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
        dmTempUserPhones.push(freshBatchPhone);
        const t0 = performance.now();
        await authService.register({
          name: `Timing New ${i}`,
          email: `dm.time.new.${i}.${dmSeed}@agrosadhan.com`,
          phone: freshBatchPhone,
          password: 'Password123',
          role: Role.FARMER,
          wardId: bmcWard2!.id,
        });
        newRegTimings.push(performance.now() - t0);
      }
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await authService.register({
          name: `Timing Dup ${i}`,
          email: `dm.time.dup.${i}.${dmSeed}@agrosadhan.com`,
          phone: dmFarmerPhone,
          password: 'Password123',
          role: Role.FARMER,
          wardId: bmcWard2!.id,
        });
        dupRegTimings.push(performance.now() - t0);
      }
      await notificationsService.flush();

      const dmNewAvgMs =
        newRegTimings.reduce((acc, v) => acc + v, 0) / newRegTimings.length;
      const dmDupAvgMs =
        dupRegTimings.reduce((acc, v) => acc + v, 0) / dupRegTimings.length;
      const dmTimingDiffMs = Math.abs(dmNewAvgMs - dmDupAvgMs);

      assert(
        dmTimingDiffMs < 150,
        `Demo Mode and Silent Registration: 5x new avg (${dmNewAvgMs.toFixed(1)}ms) vs duplicate avg (${dmDupAvgMs.toFixed(1)}ms) differs by ${dmTimingDiffMs.toFixed(1)}ms (< 150ms)`,
      );

      // 5. devOtpCode appears under NODE_ENV=test and stays absent under development and production
      process.env.DEMO_MODE = '1';
      process.env.NODE_ENV = 'test';
      const pTestPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      dmTempUserPhones.push(pTestPhone);
      const envTestRes = await authService.register({
        name: 'Env Test Farmer',
        email: `dm.env.test.${dmSeed}@agrosadhan.com`,
        phone: pTestPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });

      process.env.NODE_ENV = 'development';
      const pDevPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      dmTempUserPhones.push(pDevPhone);
      const envDevRes = await authService.register({
        name: 'Env Dev Farmer',
        email: `dm.env.dev.${dmSeed}@agrosadhan.com`,
        phone: pDevPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });

      process.env.NODE_ENV = 'production';
      const pProdPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      dmTempUserPhones.push(pProdPhone);
      const envProdRes = await authService.register({
        name: 'Env Prod Farmer',
        email: `dm.env.prod.${dmSeed}@agrosadhan.com`,
        phone: pProdPhone,
        password: 'Password123',
        role: Role.FARMER,
        wardId: bmcWard2!.id,
      });
      await notificationsService.flush();

      assert(
        typeof envTestRes.devOtpCode === 'string' &&
          /^\d{6}$/.test(envTestRes.devOtpCode) &&
          !('devOtpCode' in envDevRes) &&
          !('devOtpCode' in envProdRes),
        'Demo Mode and Silent Registration: devOtpCode appears only under NODE_ENV=test and stays absent in development and production',
      );
    } finally {
      await notificationsService.flush();
      demoOutboxService.clear();
      await new Promise<void>((resolve) => demoHttpServer.close(() => resolve()));

      const restoreEnv = (key: keyof typeof dmOrigEnv) => {
        if (dmOrigEnv[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = dmOrigEnv[key];
        }
      };
      restoreEnv('DEMO_MODE');
      restoreEnv('NODE_ENV');
      restoreEnv('NOTIFY_SMS_DRIVER');
      restoreEnv('NOTIFY_EMAIL_DRIVER');

      if (dmTempUserPhones.length > 0) {
        const dmUsers = await prisma.user.findMany({
          where: { phone: { in: dmTempUserPhones } },
          select: { id: true },
        });
        const dmUserIds = dmUsers.map((u) => u.id);
        if (dmUserIds.length > 0) {
          await prisma.notification.deleteMany({
            where: { userId: { in: dmUserIds } },
          });
          await prisma.user.deleteMany({
            where: { id: { in: dmUserIds } },
          });
        }
      }
      await prisma.rateLimitHit.deleteMany({
        where: { bucket: { contains: 'demo/outbox' } },
      });
    }
}
