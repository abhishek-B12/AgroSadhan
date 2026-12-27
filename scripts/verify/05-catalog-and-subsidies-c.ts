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


export async function runCatalogAndSubsidiesCPart2(ctx: VerifyContext, locals: Record<string, any>): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, ktmWard1 } = shared;
  const { seSeed, seTempAppIds, unitPiece, estCat, emptySchemeCat, seAdmin, seKtmOfficer, seUnverifiedOfficer, seFarmer1, seFarmer2, seKtmFarmer, sePendingVerifyUser, estProduct, noSchemeProduct, futureDate, bmcHighCapped, ktmLive } = locals;
      // 2. subsidyAvailable filter with QueryProductsDto Transform ('1' / 'true') & municipalityId
      const dtoBoolTrue = plainToInstance(QueryProductsDto, { subsidyAvailable: 'true' });
      const dtoBoolOne = plainToInstance(QueryProductsDto, { subsidyAvailable: '1' });
      const filteredSubTrue = await productsService.findAll({
        subsidyAvailable: true,
        search: String(seSeed),
        limit: 50,
      });
      const filteredSubMuni = await productsService.findAll({
        subsidyAvailable: true,
        municipalityId: bharatpurMunicipality!.id,
        categoryId: emptySchemeCat.id,
        limit: 50,
      });

      assert(
        dtoBoolTrue.subsidyAvailable === true &&
          dtoBoolOne.subsidyAvailable === true &&
          filteredSubTrue.items.some((p) => p.id === estProduct.id) &&
          filteredSubTrue.items.every((p) => p.id !== noSchemeProduct.id) &&
          filteredSubMuni.items.length === 0,
        'Subsidy Estimates, Vouchers and Officer Console: findAll subsidyAvailable filters by live scheme categories & municipalityId via AND',
      );

      // 3 & 4. Create claims: approved BMC claim (with standardPrice=9000, 60% capped 4000), pending BMC claim, and approved KTM claim (standardPrice=null)
      const nowTime = Date.now();
      const bmcApprovedApp = await prisma.subsidyApplication.create({
        data: {
          schemeId: bmcHighCapped.id,
          farmerId: seFarmer1.id,
          requestedUnits: 2,
          citizenshipDoc: 'se_cit1.pdf',
          landCertificateDoc: 'se_land1.pdf',
          landArea: '2 Kattha',
          status: ApplicationStatus.APPROVED,
          verifiedById: officerUser!.id,
          verifiedAt: new Date(nowTime - 5000),
          appliedDate: new Date(nowTime - 20_000),
        },
      });
      seTempAppIds.push(bmcApprovedApp.id);

      const bmcPendingApp = await prisma.subsidyApplication.create({
        data: {
          schemeId: bmcHighCapped.id,
          farmerId: seFarmer1.id,
          requestedUnits: 1,
          citizenshipDoc: 'se_cit2.pdf',
          landCertificateDoc: 'se_land2.pdf',
          landArea: '1 Kattha',
          status: ApplicationStatus.PENDING,
          appliedDate: new Date(nowTime - 30_000), // older timestamp than approved, yet must sort FIRST
        },
      });
      seTempAppIds.push(bmcPendingApp.id);

      const ktmApprovedNoPriceApp = await prisma.subsidyApplication.create({
        data: {
          schemeId: ktmLive.id,
          farmerId: seKtmFarmer.id,
          requestedUnits: 2,
          citizenshipDoc: 'se_ktm_cit.pdf',
          landCertificateDoc: 'se_ktm_land.pdf',
          landArea: '3 Ana',
          status: ApplicationStatus.APPROVED,
          verifiedById: seKtmOfficer.id,
          verifiedAt: new Date(nowTime - 2000),
          appliedDate: new Date(nowTime - 10_000),
        },
      });
      seTempAppIds.push(ktmApprovedNoPriceApp.id);

      const expectedBmcCode = `AG-SUB-${new Date(bmcApprovedApp.appliedDate).getFullYear()}-${String(bmcApprovedApp.id).padStart(5, '0')}`;
      const farmerVoucher = await subsidiesService.getApplicationVoucher(
        seFarmer1.id,
        bmcApprovedApp.id,
      );

      let pendingVoucherBlocked = false;
      try {
        await subsidiesService.getApplicationVoucher(seFarmer1.id, bmcPendingApp.id);
      } catch (e) {
        if (
          e instanceof BadRequestException &&
          e.message === 'Voucher exists only for approved claims'
        ) {
          pendingVoucherBlocked = true;
        }
      }

      let secondFarmerVoucherBlocked = false;
      try {
        await subsidiesService.getApplicationVoucher(seFarmer2.id, bmcApprovedApp.id);
      } catch (e) {
        if (e instanceof ForbiddenException) secondFarmerVoucherBlocked = true;
      }

      const bmcOfficerVoucher = await subsidiesService.getApplicationVoucher(
        officerUser!.id,
        bmcApprovedApp.id,
      );

      let ktmOfficerVoucherBlocked = false;
      try {
        await subsidiesService.getApplicationVoucher(
          seKtmOfficer.id,
          bmcApprovedApp.id,
        );
      } catch (e) {
        if (e instanceof ForbiddenException) ktmOfficerVoucherBlocked = true;
      }

      const nullPriceVoucher = await subsidiesService.getApplicationVoucher(
        seKtmFarmer.id,
        ktmApprovedNoPriceApp.id,
      );

      const codeLookup = await subsidiesService.getVoucherByCode(
        officerUser!.id,
        expectedBmcCode,
      );
      const wrongYearCode = `AG-SUB-1999-${String(bmcApprovedApp.id).padStart(5, '0')}`;
      let wrongYearRejected = false;
      let badFormatRejected = false;
      try {
        await subsidiesService.getVoucherByCode(officerUser!.id, wrongYearCode);
      } catch (e) {
        if (e instanceof NotFoundException) wrongYearRejected = true;
      }
      try {
        await subsidiesService.getVoucherByCode(officerUser!.id, 'BAD-CODE');
      } catch (e) {
        if (e instanceof NotFoundException) badFormatRejected = true;
      }

      assert(
        farmerVoucher.voucherCode === expectedBmcCode &&
          farmerVoucher.standardPrice === 9000 &&
          farmerVoucher.grantPerUnit === 4000 &&
          farmerVoucher.farmerPayPerUnit === 5000 &&
          farmerVoucher.totalGrant === 8000 &&
          farmerVoucher.totalFarmerPay === 10000 &&
          farmerVoucher.approvingOfficerName === officerUser!.name &&
          pendingVoucherBlocked &&
          secondFarmerVoucherBlocked &&
          bmcOfficerVoucher.voucherCode === expectedBmcCode &&
          ktmOfficerVoucherBlocked &&
          nullPriceVoucher.standardPrice === null &&
          nullPriceVoucher.grantPerUnit === null &&
          nullPriceVoucher.totalGrant === null &&
          nullPriceVoucher.totalFarmerPay === null &&
          codeLookup.voucherCode === expectedBmcCode &&
          wrongYearRejected &&
          badFormatRejected,
        'Subsidy Estimates, Vouchers and Officer Console: vouchers compute exact code/amounts, enforce scoping, handle null standardPrice, and validate voucher code format/year',
      );

      // 5 & 6. Officer dashboard + schemes + claims queue (Bharatpur ignores municipalityId; Admin switches to Kathmandu)
      const [
        expectedBmcActiveCount,
        expectedBmcQuotaAgg,
        expectedBmcPendingClaims,
        expectedBmcApprovedClaims,
        expectedBmcRejectedClaims,
        expectedBmcPendingUsers,
      ] = await Promise.all([
        prisma.subsidyScheme.count({
          where: {
            municipalityId: bharatpurMunicipality!.id,
            status: SchemeStatus.ACTIVE,
          },
        }),
        prisma.subsidyScheme.aggregate({
          where: {
            municipalityId: bharatpurMunicipality!.id,
            status: SchemeStatus.ACTIVE,
          },
          _sum: { totalQuota: true, remainingQuota: true },
        }),
        prisma.subsidyApplication.count({
          where: {
            scheme: { municipalityId: bharatpurMunicipality!.id },
            status: ApplicationStatus.PENDING,
          },
        }),
        prisma.subsidyApplication.count({
          where: {
            scheme: { municipalityId: bharatpurMunicipality!.id },
            status: ApplicationStatus.APPROVED,
          },
        }),
        prisma.subsidyApplication.count({
          where: {
            scheme: { municipalityId: bharatpurMunicipality!.id },
            status: ApplicationStatus.REJECTED,
          },
        }),
        prisma.user.count({
          where: {
            role: { in: [Role.FARMER, Role.VENDOR] },
            verificationStatus: VerificationStatus.PENDING_VERIFICATION,
            ward: { municipalityId: bharatpurMunicipality!.id },
          },
        }),
      ]);

      // Officer passes Kathmandu ID — must be ignored and still return Bharatpur counts
      const bmcDash = await subsidiesService.getOfficerDashboard(
        officerUser!.id,
        ktmWard1!.municipalityId,
      );
      const adminKtmDash = await subsidiesService.getOfficerDashboard(
        seAdmin.id,
        ktmWard1!.municipalityId,
      );
      const bmcOfficerSchemes = await subsidiesService.getOfficerSchemes(
        officerUser!.id,
        { page: 1, limit: 50, municipalityId: ktmWard1!.municipalityId },
      );
      const bmcHighSchemeRow = bmcOfficerSchemes.items.find(
        (s) => s.id === bmcHighCapped.id,
      );

      const bmcClaimsQueue = await subsidiesService.getOfficerClaims(
        officerUser!.id,
        {
          status: 'all',
          search: String(seSeed),
          page: 1,
          limit: 20,
          municipalityId: ktmWard1!.municipalityId,
        },
      );
      const bmcPendingOnly = await subsidiesService.getOfficerClaims(
        officerUser!.id,
        {
          status: 'pending',
          search: String(seSeed),
          page: 1,
          limit: 20,
        },
      );

      assert(
        bmcDash.municipalityId === bharatpurMunicipality!.id &&
          bmcDash.activeSchemes === expectedBmcActiveCount &&
          bmcDash.totalQuotaOfActiveSchemes === (expectedBmcQuotaAgg._sum.totalQuota ?? 0) &&
          bmcDash.remainingQuotaOfActiveSchemes === (expectedBmcQuotaAgg._sum.remainingQuota ?? 0) &&
          bmcDash.pendingClaims === expectedBmcPendingClaims &&
          bmcDash.approvedClaims === expectedBmcApprovedClaims &&
          bmcDash.rejectedClaims === expectedBmcRejectedClaims &&
          bmcDash.pendingVerifications === expectedBmcPendingUsers &&
          adminKtmDash.municipalityId === ktmWard1!.municipalityId &&
          bmcHighSchemeRow?.pendingClaimsCount === 1 &&
          bmcClaimsQueue.items.length === 2 &&
          bmcClaimsQueue.items[0].id === bmcPendingApp.id &&
          bmcClaimsQueue.items[1].id === bmcApprovedApp.id &&
          bmcClaimsQueue.items.every((c) => c.id !== ktmApprovedNoPriceApp.id) &&
          bmcPendingOnly.items.length === 1 &&
          bmcPendingOnly.items[0].status === ApplicationStatus.PENDING,
        'Subsidy Estimates, Vouchers and Officer Console: officer dashboard, schemes, and pending-first claims queue enforce municipality scoping and match DB',
      );

      // 7. Unverified officer phone (isVerified: false) fails every officer route + UsersService verification endpoints
      const expectUnverifiedOfficerErr = async (fn: () => Promise<any>) => {
        try {
          await fn();
          return false;
        } catch (e: any) {
          return (
            e instanceof ForbiddenException &&
            e.message === 'Officer phone number is not verified'
          );
        }
      };

      const unverResults = await Promise.all([
        expectUnverifiedOfficerErr(() =>
          subsidiesService.createScheme(seUnverifiedOfficer.id, {
            title: 'Blocked Unverified Scheme',
            description: 'Must fail',
            municipalityId: bharatpurMunicipality!.id,
            categoryId: estCat.id,
            unitId: unitPiece!.id,
            subsidyPercentage: 40,
            maxAmount: 1000,
            totalQuota: 5,
            fiscalYear: '2081/82',
            deadline: futureDate.toISOString(),
          }),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.updateSchemeStatus(seUnverifiedOfficer.id, bmcHighCapped.id, {
            status: SchemeStatus.CLOSED,
          }),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.getSchemeApplications(seUnverifiedOfficer.id, bmcHighCapped.id),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.reviewApplication(seUnverifiedOfficer.id, bmcPendingApp.id, {
            status: ApplicationStatus.APPROVED,
          }),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.getApplicationVoucher(seUnverifiedOfficer.id, bmcApprovedApp.id),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.getVoucherByCode(seUnverifiedOfficer.id, expectedBmcCode),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.getOfficerDashboard(seUnverifiedOfficer.id),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.getOfficerSchemes(seUnverifiedOfficer.id, {}),
        ),
        expectUnverifiedOfficerErr(() =>
          subsidiesService.getOfficerClaims(seUnverifiedOfficer.id, {}),
        ),
        expectUnverifiedOfficerErr(() =>
          usersService.listPendingVerifications(seUnverifiedOfficer.id),
        ),
        expectUnverifiedOfficerErr(() =>
          usersService.reviewVerification(seUnverifiedOfficer.id, sePendingVerifyUser.id, {
            status: VerificationStatus.REJECTED,
            notes: 'Should not reach',
          }),
        ),
      ]);

      assert(
        unverResults.every(Boolean),
        'Subsidy Estimates, Vouchers and Officer Console: OFFICER with isVerified=false is blocked on every officer route, listPendingVerifications, and reviewVerification',
      );
}
