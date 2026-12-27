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


export async function runScopeAndHardeningC(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, categorySeeds, ktmWard1 } = shared;
    // -------------------------------------------------------------------------
    // Rate Limit and OTP Lockout
    // -------------------------------------------------------------------------
    console.log('\n--- Rate Limit and OTP Lockout ---');
    const rateSeed = Date.now();
    const rlFarmerPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const rlReg = await authService.register({
      name: 'Rate Limit Test Farmer',
      email: `ratelimit.farmer.${rateSeed}@agrosadhan.com`,
      phone: rlFarmerPhone,
      password: 'securePassword123',
      role: Role.FARMER,
      wardId: bmcWard2!.id,
    });
    const rlFarmerId = await requireUserIdByPhone(rlFarmerPhone);
    const initialOtp = rlReg.devOtpCode!;
    assert(rlFarmerId > 0 && !!initialOtp, 'Rate Limit and OTP Lockout: temporary farmer registered with devOtpCode');

    // 1. Send 5 wrong tokens to verifyOtp
    let fifthMissNormalMsg = false;
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        await authService.verifyOtp({
          phone: rlFarmerPhone,
          token: `00000${attempt}`,
        });
      } catch (err) {
        if (
          attempt === 5 &&
          err instanceof BadRequestException &&
          err.message === 'Invalid or expired OTP token.'
        ) {
          fifthMissNormalMsg = true;
        }
      }
    }
    const lockedPhoneToken = await prisma.verificationToken.findFirst({
      where: { userId: rlFarmerId, type: 'PHONE_VERIFICATION' },
      orderBy: { id: 'desc' },
    });
    assert(
      fifthMissNormalMsg &&
        lockedPhoneToken?.isUsed === true &&
        lockedPhoneToken?.attempts === 5,
      'Rate Limit and OTP Lockout: 5th wrong verifyOtp attempt marks token used in DB while throwing the standard invalid message',
    );

    // 2. Confirm correct token fails afterward with the normal invalid message
    let correctTokenLockedOut = false;
    try {
      await authService.verifyOtp({
        phone: rlFarmerPhone,
        token: initialOtp,
      });
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message === 'Invalid or expired OTP token.'
      ) {
        correctTokenLockedOut = true;
      }
    }
    assert(
      correctTokenLockedOut,
      'Rate Limit and OTP Lockout: correct token fails with normal invalid message after 5 misses',
    );

    // 3. Request new code via requestOtp; confirm old code fails and new code works
    const reqOtp1 = await authService.requestOtp({ phone: rlFarmerPhone });
    let oldCodeFailedAfterResend = false;
    try {
      await authService.verifyOtp({
        phone: rlFarmerPhone,
        token: initialOtp,
      });
    } catch (err) {
      if (err instanceof BadRequestException) {
        oldCodeFailedAfterResend = true;
      }
    }
    assert(
      oldCodeFailedAfterResend,
      'Rate Limit and OTP Lockout: old OTP code fails after requestOtp issues a new code',
    );

    const verifyNewOtp = await authService.verifyOtp({
      phone: rlFarmerPhone,
      token: reqOtp1.devOtpCode!,
    });
    assert(
      verifyNewOtp.isVerified === true,
      'Rate Limit and OTP Lockout: new OTP code from requestOtp succeeds',
    );

    // 4. Call requestOtp until the third request in 15 minutes returns neutral success with no 4th token and no devOtpCode
    const reqOtp2 = await authService.requestOtp({ phone: rlFarmerPhone });
    assert(!!reqOtp2.devOtpCode, 'Rate Limit and OTP Lockout: second requestOtp succeeds');

    const reqOtp3 = await authService.requestOtp({ phone: rlFarmerPhone });
    const rlTokenCount = await prisma.verificationToken.count({
      where: {
        userId: rlFarmerId,
        type: 'PHONE_VERIFICATION',
      },
    });
    assert(
      reqOtp3.message === reqOtp2.message &&
        !('devOtpCode' in reqOtp3) &&
        rlTokenCount === 3,
      'Rate Limit and OTP Lockout: 3rd requestOtp within 15 minutes returns identical success shape without devOtpCode or creating a 4th token',
    );

    // Clean up temporary Rate Limit and OTP Lockout records
    await prisma.user.delete({
      where: { id: rlFarmerId },
    });

    // -------------------------------------------------------------------------
    // Admin Account Controls
    // -------------------------------------------------------------------------
    console.log('\n--- Admin Account Controls ---');
    const adminCtrlSeed = Date.now();

    let ctrlAdmin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
    let createdCtrlAdmin = false;
    if (!ctrlAdmin) {
      ctrlAdmin = await prisma.user.create({
        data: {
          name: 'Admin Controls Test Admin',
          email: `ctrl.admin.${adminCtrlSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_ctrl_admin_password',
          role: Role.ADMIN,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
        },
      });
      createdCtrlAdmin = true;
    }

    const ctrlFarmer = await prisma.user.create({
      data: {
        name: 'Admin Controls Verified Farmer',
        email: `ctrl.farmer.${adminCtrlSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_ctrl_farmer_password',
        role: Role.FARMER,
        verificationStatus: VerificationStatus.VERIFIED,
        isVerified: true,
        wardId: bmcWard2!.id,
      },
    });

    const ctrlVendor = await prisma.user.create({
      data: {
        name: 'Admin Controls Verified Vendor',
        email: `ctrl.vendor.${adminCtrlSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_ctrl_vendor_password',
        role: Role.VENDOR,
        verificationStatus: VerificationStatus.VERIFIED,
        isVerified: true,
        wardId: bmcWard2!.id,
        vendorProfile: {
          create: {
            businessName: `Ctrl Agro Suppliers ${adminCtrlSeed}`,
            panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
            shopAddress: 'Bharatpur-2, Chitwan',
          },
        },
      },
    });

    // 1. OFFICER calling adminSetWard fails with ForbiddenException
    let officerSetWardBlocked = false;
    try {
      await usersService.adminSetWard(officerUser!.id, ctrlFarmer.id, {
        wardId: ktmWard1!.id,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        officerSetWardBlocked = true;
      }
    }
    assert(
      officerSetWardBlocked,
      'Admin Account Controls: OFFICER calling adminSetWard fails with ForbiddenException',
    );

    // 2. ADMIN moves verified temporary farmer from Bharatpur Ward 2 to Kathmandu Ward 1 -> PENDING_VERIFICATION
    const movedFarmer = await usersService.adminSetWard(
      ctrlAdmin.id,
      ctrlFarmer.id,
      { wardId: ktmWard1!.id },
    );
    assert(
      movedFarmer.wardId === ktmWard1!.id &&
        movedFarmer.verificationStatus === VerificationStatus.PENDING_VERIFICATION,
      'Admin Account Controls: ADMIN moves verified farmer to Kathmandu Ward 1 and resets verificationStatus to PENDING_VERIFICATION',
    );

    // 3. adminSetWard on an OFFICER target fails
    let officerTargetBlocked = false;
    try {
      await usersService.adminSetWard(ctrlAdmin.id, officerUser!.id, {
        wardId: ktmWard1!.id,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        officerTargetBlocked = true;
      }
    }
    assert(
      officerTargetBlocked,
      'Admin Account Controls: adminSetWard on OFFICER target fails with ForbiddenException',
    );

    // 4. OFFICER calling revokeVerification fails
    let officerRevokeBlocked = false;
    try {
      await usersService.revokeVerification(officerUser!.id, ctrlVendor.id, {
        reason: 'Attempted officer revoke',
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        officerRevokeBlocked = true;
      }
    }
    assert(
      officerRevokeBlocked,
      'Admin Account Controls: OFFICER calling revokeVerification fails with ForbiddenException',
    );

    // 5. Revoking without a reason fails validation
    const revokeValidationPipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });
    let revokeMissingReasonFailed = false;
    try {
      await revokeValidationPipe.transform(
        { reason: '' },
        { type: 'body', metatype: RevokeVerificationDto },
      );
    } catch (err) {
      if (err instanceof BadRequestException) {
        revokeMissingReasonFailed = true;
      }
    }
    assert(
      revokeMissingReasonFailed,
      'Admin Account Controls: revoking without reason fails validation',
    );

    // 6. Revoking a verified temporary vendor succeeds and sets REJECTED with reason
    const revokeReason = 'Expired PAN registration document';
    const revokedVendorRes = await usersService.revokeVerification(
      ctrlAdmin.id,
      ctrlVendor.id,
      { reason: revokeReason },
    );
    const revokedVendorProfile = await usersService.getProfile(ctrlVendor.id);
    assert(
      revokedVendorRes.status === VerificationStatus.REJECTED &&
        revokedVendorProfile.verificationNotes === revokeReason,
      'Admin Account Controls: ADMIN revoking verified vendor sets REJECTED with reason',
    );

    // 7. Revoked vendor fails productsService.create
    let revokedVendorCreateBlocked = false;
    try {
      await productsService.create(ctrlVendor.id, {
        title: `Revoked Vendor Product ${adminCtrlSeed}`,
        description: 'Should be blocked after admin revocation',
        categoryId: categorySeeds!.id,
        unitId: unitBag!.id,
        price: 1100,
        stockQuantity: 3,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        revokedVendorCreateBlocked = true;
      }
    }
    assert(
      revokedVendorCreateBlocked,
      'Admin Account Controls: revoked vendor fails productsService.create with ForbiddenException',
    );

    // 8. Revoking an account that is not VERIFIED fails with BadRequestException
    let nonVerifiedRevokeBlocked = false;
    try {
      await usersService.revokeVerification(ctrlAdmin.id, ctrlFarmer.id, {
        reason: 'Not verified anymore',
      });
    } catch (err) {
      if (err instanceof BadRequestException) {
        nonVerifiedRevokeBlocked = true;
      }
    }
    assert(
      nonVerifiedRevokeBlocked,
      'Admin Account Controls: revoking non-VERIFIED account fails with BadRequestException',
    );

    // Delete all temporary Admin Account Controls records
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [
            ctrlFarmer.id,
            ctrlVendor.id,
            ...(createdCtrlAdmin ? [ctrlAdmin.id] : []),
          ],
        },
      },
    });

}
