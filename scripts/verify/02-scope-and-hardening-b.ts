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


export async function runScopeAndHardeningB(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, categorySeeds, ktmWard1 } = shared;
    // -------------------------------------------------------------------------
    // Document Verification Review
    // -------------------------------------------------------------------------
    console.log('\n--- Document Verification Review ---');
    const docReviewSeed = Date.now();

    const docFarmerPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const docFarmerReg = await authService.register({
      name: 'Doc Review Bharatpur Farmer',
      email: `doc.farmer.${docReviewSeed}@agrosadhan.com`,
      phone: docFarmerPhone,
      password: 'securePassword123',
      role: Role.FARMER,
      wardId: bmcWard2!.id,
      citizenshipNumber: `27-02-${docReviewSeed % 100000}`,
    });

    const docVendorPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const docVendorReg = await authService.register({
      name: 'Doc Review Kathmandu Vendor',
      email: `doc.vendor.${docReviewSeed}@agrosadhan.com`,
      phone: docVendorPhone,
      password: 'securePassword123',
      role: Role.VENDOR,
      wardId: ktmWard1!.id,
      businessName: `KTM Doc Review Agro ${docReviewSeed}`,
      panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
      shopAddress: 'Kathmandu-1, Bagmati',
    });

    const unverifiedPhoneFarmerPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    await authService.register({
      name: 'Unverified Phone Farmer',
      email: `doc.unverified.${docReviewSeed}@agrosadhan.com`,
      phone: unverifiedPhoneFarmerPhone,
      password: 'securePassword123',
      role: Role.FARMER,
      wardId: bmcWard2!.id,
    });
    const docFarmerId = await requireUserIdByPhone(docFarmerPhone);
    const docVendorId = await requireUserIdByPhone(docVendorPhone);
    const unverifiedPhoneFarmerId = await requireUserIdByPhone(unverifiedPhoneFarmerPhone);

    await authService.verifyOtp({
      phone: docFarmerPhone,
      token: docFarmerReg.devOtpCode!,
    });
    await authService.verifyOtp({
      phone: docVendorPhone,
      token: docVendorReg.devOtpCode!,
    });

    // 1. Bharatpur officer lists pending users and sees Bharatpur farmer but not Kathmandu vendor
    const officerPending = await usersService.listPendingVerifications(officerUser!.id);
    const seesDocFarmer = officerPending.some((u) => u.id === docFarmerId);
    const hidesKtmVendor = officerPending.every((u) => u.id !== docVendorId);
    const noPasswordExposed = officerPending.every((u) => !('password' in u));
    assert(
      seesDocFarmer && hidesKtmVendor && noPasswordExposed,
      'Document Verification Review: Bharatpur officer sees Bharatpur farmer, excludes Kathmandu vendor, omits password',
    );

    // 2. Kathmandu vendor review by Bharatpur officer fails with ForbiddenException
    let crossMuniReviewBlocked = false;
    try {
      await usersService.reviewVerification(officerUser!.id, docVendorId, {
        status: VerificationStatus.VERIFIED,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        crossMuniReviewBlocked = true;
      }
    }
    assert(
      crossMuniReviewBlocked,
      'Document Verification Review: Bharatpur officer fails reviewing Kathmandu vendor with ForbiddenException',
    );

    // 3. Rejecting farmer without notes fails validation (ValidationPipe)
    const dtoValidationPipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });
    let rejectWithoutNotesFailed = false;
    try {
      await dtoValidationPipe.transform(
        { status: VerificationStatus.REJECTED },
        { type: 'body', metatype: ReviewVerificationDto },
      );
    } catch (err) {
      if (err instanceof BadRequestException) {
        rejectWithoutNotesFailed = true;
      }
    }
    assert(
      rejectWithoutNotesFailed,
      'Document Verification Review: rejecting without notes fails ValidationPipe',
    );

    // 4. Rejecting with notes succeeds and sets REJECTED
    const rejectedFarmer = await usersService.reviewVerification(
      officerUser!.id,
      docFarmerId,
      {
        status: VerificationStatus.REJECTED,
        notes: 'Blurry citizenship scan',
      },
    );
    assert(
      rejectedFarmer.verificationStatus === VerificationStatus.REJECTED,
      'Document Verification Review: rejecting with notes sets verificationStatus to REJECTED',
    );
    const rejectedProfile = await usersService.getProfile(docFarmerId);
    assert(
      rejectedProfile.verificationNotes === 'Blurry citizenship scan' &&
        rejectedProfile.verifiedAt !== null,
      'Document Verification Review: getProfile returns verificationNotes and verifiedAt after rejection',
    );

    // 5. Upload required farmer documents, then approving the rejected farmer succeeds and sets VERIFIED with verifiedAt filled
    const samplePdfBuffer = Buffer.from('%PDF-1.4\n%AgroSadhan test document\n');
    const samplePngBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    await documentsService.upload(docFarmerId, DocumentType.CITIZENSHIP, {
      buffer: samplePdfBuffer,
      originalname: 'citizenship.pdf',
      mimetype: 'application/pdf',
      size: samplePdfBuffer.length,
    });
    await documentsService.upload(
      docFarmerId,
      DocumentType.LAND_CERTIFICATE,
      {
        buffer: samplePngBuffer,
        originalname: 'lalpurja.png',
        mimetype: 'image/png',
        size: samplePngBuffer.length,
      },
    );

    const approvedFarmer = await usersService.reviewVerification(
      officerUser!.id,
      docFarmerId,
      {
        status: VerificationStatus.VERIFIED,
        notes: 'Re-submitted citizenship verified',
      },
    );
    assert(
      approvedFarmer.verificationStatus === VerificationStatus.VERIFIED &&
        approvedFarmer.verifiedAt !== null,
      'Document Verification Review: approving rejected farmer sets VERIFIED with verifiedAt filled',
    );

    // 6. Second approval fails with BadRequestException
    let secondApprovalBlocked = false;
    try {
      await usersService.reviewVerification(officerUser!.id, docFarmerId, {
        status: VerificationStatus.VERIFIED,
      });
    } catch (err) {
      if (err instanceof BadRequestException) {
        secondApprovalBlocked = true;
      }
    }
    assert(
      secondApprovalBlocked,
      'Document Verification Review: second approval fails with BadRequestException',
    );

    // 7. User with unverified phone fails with BadRequestException
    let unverifiedPhoneReviewBlocked = false;
    try {
      await usersService.reviewVerification(
        officerUser!.id,
        unverifiedPhoneFarmerId,
        { status: VerificationStatus.VERIFIED },
      );
    } catch (err) {
      if (err instanceof BadRequestException) {
        unverifiedPhoneReviewBlocked = true;
      }
    }
    assert(
      unverifiedPhoneReviewBlocked,
      'Document Verification Review: reviewing user with unverified phone fails with BadRequestException',
    );

    // 8 & 9. ADMIN approves Kathmandu vendor; verified vendor creates product; revoked vendor fails update and remove
    let adminActor = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
    let createdTempAdmin = false;
    if (!adminActor) {
      adminActor = await prisma.user.create({
        data: {
          name: 'Temp Verification Admin',
          email: `doc.admin.${docReviewSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_admin_test_password',
          role: Role.ADMIN,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
        },
      });
      createdTempAdmin = true;
    }

    await documentsService.upload(
      docVendorId,
      DocumentType.BUSINESS_REGISTRATION,
      {
        buffer: samplePdfBuffer,
        originalname: 'business_registration.pdf',
        mimetype: 'application/pdf',
        size: samplePdfBuffer.length,
      },
    );

    const approvedKtmVendor = await usersService.reviewVerification(
      adminActor.id,
      docVendorId,
      {
        status: VerificationStatus.VERIFIED,
        notes: 'PAN and shop registry verified by Admin',
      },
    );
    assert(
      approvedKtmVendor.verificationStatus === VerificationStatus.VERIFIED,
      'Document Verification Review: ADMIN approves Kathmandu vendor across municipality',
    );

    const createdVendorProduct = await productsService.create(docVendorId, {
      title: `Verified Vendor Sprayer ${docReviewSeed}`,
      description: 'Commercial sprayer listed by newly verified vendor',
      categoryId: categorySeeds!.id,
      unitId: unitBag!.id,
      price: 3500,
      stockQuantity: 10,
    });
    assert(
      !!createdVendorProduct.id,
      'Document Verification Review: verified temporary vendor succeeds creating product',
    );

    // Revoke vendor verification status via Prisma
    await prisma.user.update({
      where: { id: docVendorId },
      data: { verificationStatus: VerificationStatus.REJECTED },
    });

    let revokedUpdateBlocked = false;
    try {
      await productsService.update(docVendorId, createdVendorProduct.id, {
        price: 3600,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        revokedUpdateBlocked = true;
      }
    }
    assert(
      revokedUpdateBlocked,
      'Document Verification Review: revoked vendor fails productsService.update with ForbiddenException',
    );

    let revokedRemoveBlocked = false;
    try {
      await productsService.remove(docVendorId, createdVendorProduct.id);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        revokedRemoveBlocked = true;
      }
    }
    assert(
      revokedRemoveBlocked,
      'Document Verification Review: revoked vendor fails productsService.remove with ForbiddenException',
    );

    // Delete all temporary Document Verification Review records and uploaded files
    const reviewDocRows = await prisma.userDocument.findMany({
      where: { userId: { in: [docFarmerId, docVendorId] } },
      select: { storedName: true },
    });
    for (const row of reviewDocRows) {
      fs.rmSync(path.resolve(process.cwd(), 'storage', 'documents', row.storedName), {
        force: true,
      });
    }
    await prisma.product.delete({
      where: { id: createdVendorProduct.id },
    });
    const docCleanupUserIds = [
      docFarmerId,
      docVendorId,
      unverifiedPhoneFarmerId,
      ...(createdTempAdmin ? [adminActor.id] : []),
    ];
    await prisma.user.deleteMany({
      where: { id: { in: docCleanupUserIds } },
    });

}
