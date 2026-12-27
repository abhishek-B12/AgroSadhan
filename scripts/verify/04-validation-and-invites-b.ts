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


export async function runValidationAndInvitesB(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs } = shared;
    // -------------------------------------------------------------------------
    // Persistent Rate Limits and Nepali Input
    // -------------------------------------------------------------------------
    console.log('\n--- Persistent Rate Limits and Nepali Input ---');

    // 1. Nepali Unicode name and Devanagari digit validation
    const nepaliReg1 = plainToInstance(RegisterDto, {
      name: 'राम बहादुर थापा',
      email: 'nepali.farmer1@agrosadhan.com',
      phone: '9811112222',
      password: 'Password1',
      citizenshipNumber: '३७-०१-७६-१२३४५',
    });
    const nepaliReg2 = plainToInstance(RegisterDto, {
      name: 'सुनिल श्रेष्ठ',
      email: 'nepali.farmer2@agrosadhan.com',
      phone: '9811113333',
      password: 'Password1',
    });
    const nepaliProfile = plainToInstance(UpdateProfileDto, {
      name: 'राम बहादुर थापा',
      citizenshipNumber: '३७-०१-७६-१२३४५',
    });
    assert(
      (await validate(nepaliReg1)).length === 0 &&
        (await validate(nepaliReg2)).length === 0 &&
        (await validate(nepaliProfile)).length === 0 &&
        CITIZENSHIP_REGEX.test('३७-०१-७६-१२३४५') &&
        !CITIZENSHIP_REGEX.test('abc-123'),
      'Persistent Rate Limits and Nepali Input: Nepali names and Devanagari citizenship digits pass while abc-123 fails',
    );

    // 2. Database-backed RateLimitGuard across instances, per-pair isolation, and window expiration
    const prlSeed = Date.now();
    const testRoutePath = `/verify-rl-${prlSeed}`;
    const testBucket = `POST:${testRoutePath}`;
    const rlLimit = 3;

    class DummyRateLimitedTarget {
      @RateLimit(rlLimit, 60)
      handle() {}
    }

    const buildFakeContext = (ip: string, identifier: string) => {
      const headers: Record<string, string> = {};
      const req = {
        method: 'POST',
        route: { path: testRoutePath },
        path: testRoutePath,
        ip,
        body: { identifier },
      };
      const res = {
        setHeader: (name: string, value: string) => {
          headers[name.toLowerCase()] = value;
        },
      };
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => req,
          getResponse: () => res,
        }),
        getHandler: () => DummyRateLimitedTarget.prototype.handle,
        getClass: () => DummyRateLimitedTarget,
      } as unknown as ExecutionContext;
      return { ctx, headers };
    };

    const reflector = new Reflector();
    const guard1 = new RateLimitGuard(reflector, prisma);
    const victimEmail = `victim.${prlSeed}@agrosadhan.com`;

    let allAllowedBeforeLimit = true;
    for (let i = 0; i < rlLimit; i++) {
      const { ctx } = buildFakeContext('198.51.100.10', victimEmail);
      const allowed = await guard1.canActivate(ctx);
      if (!allowed) allAllowedBeforeLimit = false;
    }

    let blockedOnLimitPlusOne = false;
    let retryAfterHeader = '';
    try {
      const { ctx, headers } = buildFakeContext('198.51.100.10', victimEmail);
      await guard1.canActivate(ctx);
      void headers;
    } catch (err: any) {
      if (err instanceof HttpException && err.getStatus() === 429) {
        blockedOnLimitPlusOne = true;
      }
    }
    // Capture Retry-After on a fresh fake response to verify header
    const checkHeaderCall = buildFakeContext('198.51.100.10', victimEmail);
    try {
      await guard1.canActivate(checkHeaderCall.ctx);
    } catch (err: any) {
      if (err instanceof HttpException && err.getStatus() === 429) {
        retryAfterHeader = checkHeaderCall.headers['retry-after'] || '';
      }
    }
    assert(
      allAllowedBeforeLimit &&
        blockedOnLimitPlusOne &&
        Number(retryAfterHeader) >= 1,
      'Persistent Rate Limits and Nepali Input: limit+1 requests from address A throw 429 with Retry-After',
    );

    const guard2 = new RateLimitGuard(reflector, prisma);
    let secondGuardStillBlocks = false;
    try {
      const { ctx } = buildFakeContext('198.51.100.10', victimEmail);
      await guard2.canActivate(ctx);
    } catch (err: any) {
      if (err instanceof HttpException && err.getStatus() === 429) {
        secondGuardStillBlocks = true;
      }
    }
    assert(
      secondGuardStillBlocks,
      'Persistent Rate Limits and Nepali Input: second guard instance keeps address A blocked for the same target',
    );

    const addrBCall = buildFakeContext('198.51.100.11', victimEmail);
    const addrBAllowed = await guard2.canActivate(addrBCall.ctx);
    assert(
      addrBAllowed === true,
      'Persistent Rate Limits and Nepali Input: address B reaches same target without lockout',
    );

    // Expire stored hits beyond the 60s window and confirm address A can pass again
    await prisma.rateLimitHit.updateMany({
      where: { bucket: testBucket },
      data: { createdAt: new Date(Date.now() - 120 * 1000) },
    });
    const afterExpiryCall = buildFakeContext('198.51.100.10', victimEmail);
    const allowedAfterExpiry = await guard2.canActivate(afterExpiryCall.ctx);
    assert(
      allowedAfterExpiry === true,
      'Persistent Rate Limits and Nepali Input: rows older than the window stop counting',
    );

    // 3. OTP parity across unknown phone, 1 wrong code, and 5 wrong codes
    const parityPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const unknownParityPhone = '9800077777';
    const parityReg = await authService.register({
      name: 'राम बहादुर थापा',
      email: `otp.parity.${prlSeed}@agrosadhan.com`,
      phone: parityPhone,
      password: 'Password1',
      role: Role.FARMER,
      wardId: bmcWard2!.id,
    });
    const parityUserId = await requireUserIdByPhone(parityPhone);

    const captureErr = async (fn: () => Promise<any>) => {
      try {
        await fn();
        return '';
      } catch (e: any) {
        return e.message as string;
      }
    };

    const verifyUnknownMsg = await captureErr(() =>
      authService.verifyOtp({ phone: unknownParityPhone, token: '000000' }),
    );
    const verifyKnownFirstMsg = await captureErr(() =>
      authService.verifyOtp({ phone: parityPhone, token: '000001' }),
    );
    let verifyKnownFifthMsg = '';
    for (let i = 2; i <= 5; i++) {
      verifyKnownFifthMsg = await captureErr(() =>
        authService.verifyOtp({ phone: parityPhone, token: `00000${i}` }),
      );
    }
    const verifyAfterFifthMsg = await captureErr(() =>
      authService.verifyOtp({ phone: parityPhone, token: parityReg.devOtpCode! }),
    );

    await authService.requestOtp({
      phone: parityPhone,
      type: 'PASSWORD_RESET' as any,
    });
    const resetReqParity = await prisma.verificationToken.findFirst({
      where: { userId: parityUserId, type: 'PASSWORD_RESET' },
      orderBy: { id: 'desc' },
    });
    const resetUnknownMsg = await captureErr(() =>
      authService.resetPassword({
        phone: unknownParityPhone,
        token: '000000',
        newPassword: 'Password2',
      }),
    );
    const resetKnownFirstMsg = await captureErr(() =>
      authService.resetPassword({
        phone: parityPhone,
        token: '000001',
        newPassword: 'Password2',
      }),
    );
    let resetKnownFifthMsg = '';
    for (let i = 2; i <= 5; i++) {
      resetKnownFifthMsg = await captureErr(() =>
        authService.resetPassword({
          phone: parityPhone,
          token: `00000${i}`,
          newPassword: 'Password2',
        }),
      );
    }
    const resetAfterFifthMsg = await captureErr(() =>
      authService.resetPassword({
        phone: parityPhone,
        token: resetReqParity!.token,
        newPassword: 'Password2',
      }),
    );

    assert(
      verifyUnknownMsg !== '' &&
        verifyUnknownMsg === verifyKnownFirstMsg &&
        verifyKnownFirstMsg === verifyKnownFifthMsg &&
        verifyKnownFifthMsg === verifyAfterFifthMsg &&
        resetUnknownMsg !== '' &&
        resetUnknownMsg === resetKnownFirstMsg &&
        resetKnownFirstMsg === resetKnownFifthMsg &&
        resetKnownFifthMsg === resetAfterFifthMsg,
      'Persistent Rate Limits and Nepali Input: verifyOtp and resetPassword return identical messages across unknown phone, 1 wrong code, 5 wrong codes, and locked-out next request',
    );

    // Clean up temporary Persistent Rate Limits and Nepali Input rows
    await prisma.rateLimitHit.deleteMany({
      where: { bucket: testBucket },
    });
    await prisma.user.delete({
      where: { id: parityUserId },
    });

  shared.reflector = reflector;
}
