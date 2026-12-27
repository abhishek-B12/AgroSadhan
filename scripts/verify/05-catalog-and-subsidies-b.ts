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
import { runCatalogAndSubsidiesCPart2 } from './05-catalog-and-subsidies-c';

export async function runCatalogAndSubsidiesB(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, ktmWard1 } = shared;
    // -------------------------------------------------------------------------
    // Subsidy Estimates, Vouchers and Officer Console
    // -------------------------------------------------------------------------
    console.log('\n--- Subsidy Estimates, Vouchers and Officer Console ---');
    const seSeed = Date.now();
    const seTempAppIds: number[] = [];
    const seTempSchemeIds: number[] = [];
    const seTempProductIds: number[] = [];
    const seTempCategoryIds: number[] = [];
    const seTempUserIds: number[] = [];

    try {
      const unitPiece = await prisma.measurementUnit.findFirst({
        where: { code: 'PIECE' },
      });

      // Create dedicated categories to avoid interfering with seeded categories
      const estCat = await prisma.category.create({
        data: {
          name: `Estimate Pumps ${seSeed}`,
          slug: `estimate-pumps-${seSeed}`,
          description: 'Category with temporary live/expired/exhausted schemes',
        },
      });
      seTempCategoryIds.push(estCat.id);

      const emptySchemeCat = await prisma.category.create({
        data: {
          name: `No Scheme Tools ${seSeed}`,
          slug: `no-scheme-tools-${seSeed}`,
          description: 'Category with zero live schemes',
        },
      });
      seTempCategoryIds.push(emptySchemeCat.id);

      // Admin, verified KTM officer, unverified Bharatpur officer, farmers, vendor
      let seAdmin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
      if (!seAdmin) {
        seAdmin = await prisma.user.create({
          data: {
            name: 'SE Temp Admin',
            email: `se.admin.${seSeed}@agrosadhan.gov.np`,
            phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
            password: 'hashed_se_admin_password',
            role: Role.ADMIN,
            verificationStatus: VerificationStatus.VERIFIED,
            isVerified: true,
          },
        });
        seTempUserIds.push(seAdmin.id);
      }

      const seKtmOfficer = await prisma.user.create({
        data: {
          name: 'SE KTM Officer',
          email: `se.ktm.officer.${seSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_se_ktm_officer_password',
          role: Role.OFFICER,
          officerPost: 'KTM Agronomist',
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: ktmWard1!.id,
        },
      });
      seTempUserIds.push(seKtmOfficer.id);

      const seUnverifiedOfficer = await prisma.user.create({
        data: {
          name: 'SE Unverified Phone Officer',
          email: `se.unver.officer.${seSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_se_unver_officer_password',
          role: Role.OFFICER,
          officerPost: 'Probationary Officer',
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: false,
          wardId: bmcWard2!.id,
        },
      });
      seTempUserIds.push(seUnverifiedOfficer.id);

      const seVendor = await prisma.user.create({
        data: {
          name: 'SE Vendor',
          email: `se.vendor.${seSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_se_vendor_password',
          role: Role.VENDOR,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: bmcWard2!.id,
          vendorProfile: {
            create: {
              businessName: `SE Agro Implements ${seSeed}`,
              panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
              shopAddress: 'Bharatpur-2, Chitwan',
            },
          },
        },
      });
      seTempUserIds.push(seVendor.id);

      const seFarmer1 = await prisma.user.create({
        data: {
          name: `SE Target Farmer A ${seSeed}`,
          email: `se.farmer1.${seSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_se_farmer1_password',
          role: Role.FARMER,
          citizenshipNumber: '27-01-80-11111',
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: bmcWard2!.id,
        },
      });
      seTempUserIds.push(seFarmer1.id);

      const seFarmer2 = await prisma.user.create({
        data: {
          name: `SE Second Farmer B ${seSeed}`,
          email: `se.farmer2.${seSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_se_farmer2_password',
          role: Role.FARMER,
          citizenshipNumber: '27-01-80-22222',
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: bmcWard2!.id,
        },
      });
      seTempUserIds.push(seFarmer2.id);

      const seKtmFarmer = await prisma.user.create({
        data: {
          name: `SE KTM Farmer C ${seSeed}`,
          email: `se.ktmf.${seSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_se_ktmf_password',
          role: Role.FARMER,
          citizenshipNumber: '28-01-80-33333',
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: ktmWard1!.id,
        },
      });
      seTempUserIds.push(seKtmFarmer.id);

      const sePendingVerifyUser = await prisma.user.create({
        data: {
          name: `SE Pending User ${seSeed}`,
          email: `se.pendu.${seSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_se_pendu_password',
          role: Role.FARMER,
          verificationStatus: VerificationStatus.PENDING_VERIFICATION,
          isVerified: true,
          wardId: bmcWard2!.id,
        },
      });
      seTempUserIds.push(sePendingVerifyUser.id);

      // Products: discounted pump in estCat (10,000 * 0.90 = 9,000), and tool in emptySchemeCat
      const estProduct = await productsService.create(seVendor.id, {
        title: `Solar Water Pump ${seSeed}`,
        description: 'Discounted solar water pump for testing per-municipality subsidy estimates.',
        categoryId: estCat.id,
        unitId: unitPiece!.id,
        price: 10000,
        discountPercent: 10,
        stockQuantity: 15,
      });
      seTempProductIds.push(estProduct.id);

      const noSchemeProduct = await productsService.create(seVendor.id, {
        title: `Manual Sickle ${seSeed}`,
        description: 'Hand tool in a category without active municipal schemes.',
        categoryId: emptySchemeCat.id,
        unitId: unitPiece!.id,
        price: 500,
        stockQuantity: 20,
      });
      seTempProductIds.push(noSchemeProduct.id);

      // Schemes under estCat:
      // BMC lower rate (30%, uncapped relative to 9000*0.3=2700, cap 5000) -> superseded by BMC 60% capped at 4000
      const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

      const bmcLowRate = await prisma.subsidyScheme.create({
        data: {
          title: `BMC 30% Pump Grant ${seSeed}`,
          description: 'Lower percentage BMC scheme',
          municipalityId: bharatpurMunicipality!.id,
          wardId: null,
          categoryId: estCat.id,
          unitId: unitPiece!.id,
          subsidyPercentage: 30,
          maxAmount: 5000,
          standardPrice: 9000,
          totalQuota: 10,
          remainingQuota: 8,
          perFarmerLimit: 2,
          fiscalYear: '2081/82',
          deadline: futureDate,
          status: SchemeStatus.ACTIVE,
          officerId: officerUser!.id,
        },
      });
      seTempSchemeIds.push(bmcLowRate.id);

      const bmcHighCapped = await prisma.subsidyScheme.create({
        data: {
          title: `BMC 60% Capped Pump Grant ${seSeed}`,
          description: 'Higher percentage BMC scheme capped at 4000',
          municipalityId: bharatpurMunicipality!.id,
          wardId: bmcWard2!.id,
          categoryId: estCat.id,
          unitId: unitPiece!.id,
          subsidyPercentage: 60,
          maxAmount: 4000,
          standardPrice: 9000,
          totalQuota: 12,
          remainingQuota: 9,
          perFarmerLimit: 2,
          fiscalYear: '2081/82',
          deadline: futureDate,
          status: SchemeStatus.ACTIVE,
          officerId: officerUser!.id,
        },
      });
      seTempSchemeIds.push(bmcHighCapped.id);

      // Expired BMC scheme with 80% should stay out
      const bmcExpired = await prisma.subsidyScheme.create({
        data: {
          title: `BMC Expired 80% Grant ${seSeed}`,
          description: 'Expired scheme should be excluded',
          municipalityId: bharatpurMunicipality!.id,
          wardId: null,
          categoryId: estCat.id,
          unitId: unitPiece!.id,
          subsidyPercentage: 80,
          maxAmount: 7000,
          standardPrice: 9000,
          totalQuota: 5,
          remainingQuota: 5,
          perFarmerLimit: 1,
          fiscalYear: '2081/82',
          deadline: pastDate,
          status: SchemeStatus.ACTIVE,
          officerId: officerUser!.id,
        },
      });
      seTempSchemeIds.push(bmcExpired.id);

      // KTM live uncapped scheme (50% of 9000 = 4500 <= cap 10000) & no-standardPrice scheme
      const ktmLive = await prisma.subsidyScheme.create({
        data: {
          title: `KTM 50% Pump Grant ${seSeed}`,
          description: 'KTM live scheme without standardPrice',
          municipalityId: ktmWard1!.municipalityId,
          wardId: null,
          categoryId: estCat.id,
          unitId: unitPiece!.id,
          subsidyPercentage: 50,
          maxAmount: 10000,
          standardPrice: null,
          totalQuota: 6,
          remainingQuota: 4,
          perFarmerLimit: 2,
          fiscalYear: '2081/82',
          deadline: futureDate,
          status: SchemeStatus.ACTIVE,
          officerId: seKtmOfficer.id,
        },
      });
      seTempSchemeIds.push(ktmLive.id);

      // KTM higher 90% exhausted scheme should stay out
      const ktmExhausted = await prisma.subsidyScheme.create({
        data: {
          title: `KTM Exhausted 90% Grant ${seSeed}`,
          description: 'Exhausted quota scheme should be excluded',
          municipalityId: ktmWard1!.municipalityId,
          wardId: null,
          categoryId: estCat.id,
          unitId: unitPiece!.id,
          subsidyPercentage: 90,
          maxAmount: 8000,
          standardPrice: 9000,
          totalQuota: 4,
          remainingQuota: 0,
          perFarmerLimit: 1,
          fiscalYear: '2081/82',
          deadline: futureDate,
          status: SchemeStatus.ACTIVE,
          officerId: seKtmOfficer.id,
        },
      });
      seTempSchemeIds.push(ktmExhausted.id);

      // 1. Subsidy estimates test (now grouped by municipalityId + wardNumber scope)
      const estRes = await productsService.getSubsidyEstimates(estProduct.id);
      const bmcEstWard2 = estRes.estimates.find(
        (e) => e.municipalityId === bharatpurMunicipality!.id && e.wardNumber === 2,
      );
      const bmcEstAll = estRes.estimates.find(
        (e) => e.municipalityId === bharatpurMunicipality!.id && e.wardNumber === null,
      );
      const ktmEst = estRes.estimates.find(
        (e) => e.municipalityId === ktmWard1!.municipalityId && e.wardNumber === null,
      );
      const noSchemeEst = await productsService.getSubsidyEstimates(
        noSchemeProduct.id,
      );

      assert(
        estRes.sellingPrice === 9000 &&
          estRes.estimates.length === 3 &&
          bmcEstWard2?.schemeId === bmcHighCapped.id &&
          bmcEstWard2?.wardNumber === 2 &&
          bmcEstWard2?.estimatedGrant === 4000 &&
          bmcEstWard2?.estimatedFarmerPrice === 5000 &&
          bmcEstWard2?.isEstimate === true &&
          bmcEstAll?.schemeId === bmcLowRate.id &&
          bmcEstAll?.wardNumber === null &&
          bmcEstAll?.estimatedGrant === 2700 &&
          bmcEstAll?.estimatedFarmerPrice === 6300 &&
          ktmEst?.schemeId === ktmLive.id &&
          ktmEst?.wardNumber === null &&
          ktmEst?.estimatedGrant === 4500 &&
          ktmEst?.estimatedFarmerPrice === 4500 &&
          noSchemeEst.estimates.length === 0,
        'Subsidy Estimates, Vouchers and Officer Console: estimates group per municipality and ward scope, apply discount & maxAmount cap, exclude expired/exhausted schemes, and return [] when none match',
      );

      await runCatalogAndSubsidiesCPart2(ctx, { seSeed, seTempAppIds, unitPiece, estCat, emptySchemeCat, seAdmin, seKtmOfficer, seUnverifiedOfficer, seFarmer1, seFarmer2, seKtmFarmer, sePendingVerifyUser, estProduct, noSchemeProduct, futureDate, bmcHighCapped, ktmLive });
    } finally {
      if (seTempAppIds.length > 0) {
        await prisma.subsidyApplication.deleteMany({
          where: { id: { in: seTempAppIds } },
        });
      }
      if (seTempSchemeIds.length > 0) {
        await prisma.subsidyScheme.deleteMany({
          where: { id: { in: seTempSchemeIds } },
        });
      }
      if (seTempProductIds.length > 0) {
        await prisma.product.deleteMany({
          where: { id: { in: seTempProductIds } },
        });
      }
      if (seTempCategoryIds.length > 0) {
        await prisma.category.deleteMany({
          where: { id: { in: seTempCategoryIds } },
        });
      }
      if (seTempUserIds.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: seTempUserIds } },
        });
      }
    }
}
