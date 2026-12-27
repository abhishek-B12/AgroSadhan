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


export async function runScopeAndHardeningA(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, categorySeeds, farmerBharatpurDocs, createdHelperDocIds } = shared;
    // -------------------------------------------------------------------------
    // Officer Municipality Scope
    // -------------------------------------------------------------------------
    console.log('\n--- Officer Municipality Scope ---');
    const ktmWard1 = await prisma.ward.findFirst({
      where: { wardNumber: 1, municipality: { code: 'KMC-01' } },
    });
    assert(!!ktmWard1, 'Kathmandu Ward 1 exists for scope testing');

    const scopeRunSeed = Date.now();
    const ktmOfficer = await prisma.user.create({
      data: {
        name: 'Kathmandu Scope Officer',
        email: `ktm.officer.${scopeRunSeed}@agrosadhan.gov.np`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_scope_test_password',
        role: Role.OFFICER,
        officerPost: 'Agricultural Officer',
        verificationStatus: 'VERIFIED' as any,
        isVerified: true,
        wardId: ktmWard1!.id,
      },
    });

    const bharatpurScopeScheme = await subsidiesService.createScheme(officerUser!.id, {
      title: `Bharatpur Scope Test Scheme ${scopeRunSeed}`,
      description: 'AgroSadhan scheme for testing officer municipal boundary enforcement',
      municipalityId: bharatpurMunicipality!.id,
      wardId: undefined,
      categoryId: categorySeeds!.id,
      unitId: unitBag!.id,
      subsidyPercentage: 50,
      maxAmount: 2500,
      standardPrice: 2000,
      totalQuota: 5,
      perFarmerLimit: 2,
      fiscalYear: '2081/82',
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: SchemeStatus.ACTIVE,
    });
    assert(
      !!bharatpurScopeScheme.id,
      'Officer Municipality Scope: Bharatpur officer succeeds creating Bharatpur scheme',
    );

    const bharatpurScopeApp = await subsidiesService.applyForSubsidy(farmerBharatpur!.id, {
      schemeId: bharatpurScopeScheme.id,
      requestedUnits: 2,
      citizenshipDocId: farmerBharatpurDocs.citizenshipDocId,
      landCertificateDocId: farmerBharatpurDocs.landCertificateDocId,
      landArea: '3 Kattha',
    });

    // 1. Kathmandu officer fails createScheme for Bharatpur
    let ktmCreateBlocked = false;
    try {
      await subsidiesService.createScheme(ktmOfficer.id, {
        title: `Unauthorized Bharatpur Scheme ${scopeRunSeed}`,
        description: 'Should be blocked by municipality boundary',
        municipalityId: bharatpurMunicipality!.id,
        categoryId: categorySeeds!.id,
        unitId: unitBag!.id,
        subsidyPercentage: 50,
        maxAmount: 1000,
        totalQuota: 2,
        fiscalYear: '2081/82',
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        ktmCreateBlocked = true;
      }
    }
    assert(ktmCreateBlocked, 'Officer Municipality Scope: Kathmandu officer fails createScheme for Bharatpur');

    // 2. Kathmandu officer fails updateSchemeStatus on Bharatpur scheme
    let ktmStatusBlocked = false;
    try {
      await subsidiesService.updateSchemeStatus(ktmOfficer.id, bharatpurScopeScheme.id, {
        status: SchemeStatus.CLOSED,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        ktmStatusBlocked = true;
      }
    }
    assert(ktmStatusBlocked, 'Officer Municipality Scope: Kathmandu officer fails updateSchemeStatus on Bharatpur scheme');

    // 3. Kathmandu officer fails getSchemeApplications on Bharatpur scheme
    let ktmListAppsBlocked = false;
    try {
      await subsidiesService.getSchemeApplications(ktmOfficer.id, bharatpurScopeScheme.id);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        ktmListAppsBlocked = true;
      }
    }
    assert(ktmListAppsBlocked, 'Officer Municipality Scope: Kathmandu officer fails getSchemeApplications on Bharatpur scheme');

    // 4. Kathmandu officer fails reviewApplication on Bharatpur application
    let ktmReviewBlocked = false;
    try {
      await subsidiesService.reviewApplication(ktmOfficer.id, bharatpurScopeApp.application.id, {
        status: 'APPROVED' as any,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        ktmReviewBlocked = true;
      }
    }
    assert(ktmReviewBlocked, 'Officer Municipality Scope: Kathmandu officer fails reviewApplication on Bharatpur application');

    // 5. Bharatpur officer succeeds on updateSchemeStatus and getSchemeApplications
    const closedScheme = await subsidiesService.updateSchemeStatus(officerUser!.id, bharatpurScopeScheme.id, {
      status: SchemeStatus.CLOSED,
    });
    assert(
      closedScheme.status === SchemeStatus.CLOSED,
      'Officer Municipality Scope: Bharatpur officer succeeds on updateSchemeStatus',
    );

    const bhrApps = await subsidiesService.getSchemeApplications(officerUser!.id, bharatpurScopeScheme.id);
    assert(
      bhrApps.length === 1 && bhrApps[0].id === bharatpurScopeApp.application.id,
      'Officer Municipality Scope: Bharatpur officer succeeds on getSchemeApplications',
    );

    // 6. Bharatpur officer reviews application twice -> first succeeds, second fails, quota restores once
    const firstReview = await subsidiesService.reviewApplication(
      officerUser!.id,
      bharatpurScopeApp.application.id,
      {
        status: 'REJECTED' as any,
        rejectionReason: 'Document verification mismatch during scope test',
      },
    );
    assert(
      firstReview?.status === 'REJECTED',
      'Officer Municipality Scope: Bharatpur officer succeeds on first reviewApplication',
    );

    let secondReviewFailed = false;
    try {
      await subsidiesService.reviewApplication(
        officerUser!.id,
        bharatpurScopeApp.application.id,
        {
          status: 'REJECTED' as any,
          rejectionReason: 'Duplicate review attempt',
        },
      );
    } catch (err) {
      if (err instanceof BadRequestException) {
        secondReviewFailed = true;
      }
    }
    assert(secondReviewFailed, 'Officer Municipality Scope: second reviewApplication call fails');

    const schemeAfterDoubleReview = await prisma.subsidyScheme.findUnique({
      where: { id: bharatpurScopeScheme.id },
    });
    assert(
      schemeAfterDoubleReview?.remainingQuota === 5,
      'Officer Municipality Scope: quota restores once (remainingQuota = 5)',
    );

    // Clean up temporary Officer Municipality Scope records
    await prisma.subsidyApplication.deleteMany({ where: { schemeId: bharatpurScopeScheme.id } });
    await prisma.subsidyScheme.delete({ where: { id: bharatpurScopeScheme.id } });
    await prisma.user.delete({ where: { id: ktmOfficer.id } });

    // -------------------------------------------------------------------------
    // Ward Lock and Atomic Quota
    // -------------------------------------------------------------------------
    console.log('\n--- Ward Lock and Atomic Quota ---');
    const wardLockSeed = Date.now();

    // 1. Officer calling updateWard fails
    let officerWardBlocked = false;
    try {
      await usersService.updateWard(officerUser!.id, { wardId: ktmWard1!.id });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        officerWardBlocked = true;
      }
    }
    assert(
      officerWardBlocked,
      'Ward Lock and Atomic Quota: Officer calling updateWard fails with ForbiddenException',
    );

    // 2. Farmer who already has a ward fails
    let existingFarmerWardBlocked = false;
    try {
      await usersService.updateWard(farmerBharatpur!.id, { wardId: ktmWard1!.id });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        existingFarmerWardBlocked = true;
      }
    }
    assert(
      existingFarmerWardBlocked,
      'Ward Lock and Atomic Quota: Farmer who already has a ward fails with ForbiddenException',
    );

    // 3. Temporary farmer with no ward succeeds once, then fails on second call
    const tempNoWardFarmer = await prisma.user.create({
      data: {
        name: 'Temp No-Ward Farmer',
        email: `temp.noward.${wardLockSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_ward_test_password',
        role: Role.FARMER,
        verificationStatus: 'VERIFIED' as any,
        isVerified: true,
        wardId: null,
      },
    });

    const firstWardSet = await usersService.updateWard(tempNoWardFarmer.id, {
      wardId: bmcWard2!.id,
    });
    assert(
      firstWardSet.wardId === bmcWard2!.id,
      'Ward Lock and Atomic Quota: Temporary farmer with no ward succeeds setting ward once',
    );

    let secondWardSetBlocked = false;
    try {
      await usersService.updateWard(tempNoWardFarmer.id, { wardId: ktmWard1!.id });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        secondWardSetBlocked = true;
      }
    }
    assert(
      secondWardSetBlocked,
      'Ward Lock and Atomic Quota: Temporary farmer fails on second updateWard call',
    );

    // 4. Atomic quota decrement under concurrent Promise.all calls
    const tempNoWardFarmerDocs = await uploadFarmerClaimDocs(tempNoWardFarmer.id);
    const atomicQuotaScheme = await subsidiesService.createScheme(officerUser!.id, {
      title: `Atomic Quota Test Scheme ${wardLockSeed}`,
      description: 'AgroSadhan scheme for testing concurrent atomic quota decrement',
      municipalityId: bharatpurMunicipality!.id,
      wardId: undefined,
      categoryId: categorySeeds!.id,
      unitId: unitBag!.id,
      subsidyPercentage: 50,
      maxAmount: 1500,
      standardPrice: 1200,
      totalQuota: 1,
      perFarmerLimit: 1,
      fiscalYear: '2081/82',
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: SchemeStatus.ACTIVE,
    });

    const attemptApply = (
      applicantId: number,
      docs: { citizenshipDocId: number; landCertificateDocId: number },
    ) =>
      subsidiesService
        .applyForSubsidy(applicantId, {
          schemeId: atomicQuotaScheme.id,
          requestedUnits: 1,
          citizenshipDocId: docs.citizenshipDocId,
          landCertificateDocId: docs.landCertificateDocId,
          landArea: '1 Kattha',
        })
        .then((res) => ({ ok: true as const, res }))
        .catch((err) => ({ ok: false as const, err }));

    const concurrentResults = await Promise.all([
      attemptApply(farmerBharatpur!.id, farmerBharatpurDocs),
      attemptApply(tempNoWardFarmer.id, tempNoWardFarmerDocs),
    ]);

    const fulfilledCount = concurrentResults.filter((r) => r.ok).length;
    const rejectedCount = concurrentResults.filter((r) => !r.ok).length;

    assert(
      fulfilledCount === 1 && rejectedCount === 1,
      `Ward Lock and Atomic Quota: Parallel applyForSubsidy results in 1 success and 1 failure (got ${fulfilledCount} ok, ${rejectedCount} failed)`,
    );

    const postConcurrentScheme = await prisma.subsidyScheme.findUnique({
      where: { id: atomicQuotaScheme.id },
    });
    assert(
      postConcurrentScheme?.remainingQuota === 0,
      'Ward Lock and Atomic Quota: remainingQuota ends at 0 without overselling',
    );

    // Clean up temporary Ward Lock and Atomic Quota records & helper documents
    await prisma.subsidyApplication.deleteMany({
      where: { schemeId: atomicQuotaScheme.id },
    });
    await prisma.subsidyScheme.delete({
      where: { id: atomicQuotaScheme.id },
    });
    await prisma.user.delete({ where: { id: tempNoWardFarmer.id } });
    const seededHelperDocRows = await prisma.userDocument.findMany({
      where: { id: { in: createdHelperDocIds } },
      select: { id: true, storedName: true },
    });
    if (seededHelperDocRows.length > 0) {
      await prisma.userDocument.deleteMany({
        where: { id: { in: seededHelperDocRows.map((d) => d.id) } },
      });
      await documentsService.unlinkStoredFiles(
        seededHelperDocRows.map((d) => d.storedName),
      );
    }

    // -------------------------------------------------------------------------
    // Secret and OTP Hardening
    // -------------------------------------------------------------------------
    console.log('\n--- Secret and OTP Hardening ---');
    const hardeningSeed = Date.now();
    const prevNodeEnv = process.env.NODE_ENV;
    let prodTempUserId: number | null = null;
    try {
      process.env.NODE_ENV = 'production';
      const prodPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const prodReg = await authService.register({
        name: 'Prod Hardening Farmer',
        email: `prod.hardening.${hardeningSeed}@agrosadhan.com`,
        phone: prodPhone,
        password: 'securePassword123',
        role: Role.FARMER,
        wardId: bmcWard2?.id,
      });
      prodTempUserId = await requireUserIdByPhone(prodPhone);
      assert(
        prodReg.devOtpCode === undefined,
        'Secret and OTP Hardening: register in production omits devOtpCode',
      );
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
    }

    const prevJwtSecret = process.env.JWT_SECRET;
    let emptySecretThrew = false;
    try {
      delete process.env.JWT_SECRET;
      getJwtSecret();
    } catch (err) {
      if (err instanceof Error && err.message.includes('JWT_SECRET must be set to at least 32 characters')) {
        emptySecretThrew = true;
      }
    } finally {
      if (prevJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = prevJwtSecret;
      }
    }
    assert(
      emptySecretThrew,
      'Secret and OTP Hardening: getJwtSecret() throws when JWT_SECRET is cleared',
    );

    if (prodTempUserId !== null) {
      await prisma.user.delete({
        where: { id: prodTempUserId },
      });
    }

  shared.ktmWard1 = ktmWard1;
}
