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


import { runDocumentsAndCleanupCPart2 } from './03-documents-and-cleanup-c';

export async function runDocumentsAndCleanupB(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, categorySeeds, ktmWard1 } = shared;
    // -------------------------------------------------------------------------
    // Claim Documents and Cleanup
    // -------------------------------------------------------------------------
    console.log('\n--- Claim Documents and Cleanup ---');
    const cdSeed = Date.now();
    const cdPdf = Buffer.from('%PDF-1.4\n%AgroSadhan claim doc test\n');
    const cdPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);

    const cdFarmer1 = await prisma.user.create({
      data: {
        name: 'Claim Doc Farmer 1',
        email: `cd.farmer1.${cdSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: await bcrypt.hash('CdTestPass123', 10),
        role: Role.FARMER,
        verificationStatus: VerificationStatus.VERIFIED,
        isVerified: true,
        wardId: bmcWard2!.id,
      },
    });
    const cdFarmer2 = await prisma.user.create({
      data: {
        name: 'Claim Doc Farmer 2',
        email: `cd.farmer2.${cdSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_cd_password',
        role: Role.FARMER,
        verificationStatus: VerificationStatus.VERIFIED,
        isVerified: true,
        wardId: bmcWard2!.id,
      },
    });
    const cdUnverifiedFarmer = await prisma.user.create({
      data: {
        name: 'Claim Doc Unverified Farmer',
        email: `cd.unverified.${cdSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_cd_password',
        role: Role.FARMER,
        verificationStatus: VerificationStatus.PENDING_VERIFICATION,
        isVerified: true,
        wardId: bmcWard2!.id,
      },
    });

    let cdAdmin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
    let createdCdAdmin = false;
    if (!cdAdmin) {
      cdAdmin = await prisma.user.create({
        data: {
          name: 'Claim Doc Temp Admin',
          email: `cd.admin.${cdSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_cd_admin_password',
          role: Role.ADMIN,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
        },
      });
      createdCdAdmin = true;
    }

    const f1Cit = await documentsService.upload(
      cdFarmer1.id,
      DocumentType.CITIZENSHIP,
      {
        buffer: cdPdf,
        originalname: 'f1_citizenship.pdf',
        mimetype: 'application/pdf',
        size: cdPdf.length,
      },
    );
    const f1Land = await documentsService.upload(
      cdFarmer1.id,
      DocumentType.LAND_CERTIFICATE,
      {
        buffer: cdPng,
        originalname: 'f1_land.png',
        mimetype: 'image/png',
        size: cdPng.length,
      },
    );
    const f2Cit = await documentsService.upload(
      cdFarmer2.id,
      DocumentType.CITIZENSHIP,
      {
        buffer: cdPdf,
        originalname: 'f2_citizenship.pdf',
        mimetype: 'application/pdf',
        size: cdPdf.length,
      },
    );

    const cdScheme = await subsidiesService.createScheme(officerUser!.id, {
      title: `Claim Documents Test Scheme ${cdSeed}`,
      description: 'Scheme for testing linked claim documents and cleanup',
      municipalityId: bharatpurMunicipality!.id,
      categoryId: categorySeeds!.id,
      unitId: unitBag!.id,
      subsidyPercentage: 50,
      maxAmount: 2000,
      totalQuota: 10,
      perFarmerLimit: 5,
      fiscalYear: '2081/82',
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: SchemeStatus.ACTIVE,
    });

    // 1. Claim with a document id from another farmer fails
    let crossOwnerClaimBlocked = false;
    try {
      await subsidiesService.applyForSubsidy(cdFarmer1.id, {
        schemeId: cdScheme.id,
        requestedUnits: 1,
        citizenshipDocId: f2Cit.id,
        landCertificateDocId: f1Land.id,
        landArea: '1 Ropani',
      });
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('Document does not belong to your account or has the wrong type')
      ) {
        crossOwnerClaimBlocked = true;
      }
    }
    assert(
      crossOwnerClaimBlocked,
      'Claim Documents and Cleanup: claim using another farmer document id fails',
    );

    // 2. Claim with the two ids swapped fails
    let swappedIdsBlocked = false;
    try {
      await subsidiesService.applyForSubsidy(cdFarmer1.id, {
        schemeId: cdScheme.id,
        requestedUnits: 1,
        citizenshipDocId: f1Land.id,
        landCertificateDocId: f1Cit.id,
        landArea: '1 Ropani',
      });
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('Document does not belong to your account or has the wrong type')
      ) {
        swappedIdsBlocked = true;
      }
    }
    assert(
      swappedIdsBlocked,
      'Claim Documents and Cleanup: claim with swapped citizenship and land certificate ids fails',
    );

    // 3. Valid claim stores both ids and officer reads both files
    const validClaim = await subsidiesService.applyForSubsidy(cdFarmer1.id, {
      schemeId: cdScheme.id,
      requestedUnits: 1,
      citizenshipDocId: f1Cit.id,
      landCertificateDocId: f1Land.id,
      landArea: '2 Ropani',
    });
    const officerApps = await subsidiesService.getSchemeApplications(
      officerUser!.id,
      cdScheme.id,
    );
    const myApps = await subsidiesService.getMyApplications(cdFarmer1.id);
    const claimView = officerApps.find((a) => a.id === validClaim.application.id);
    const myClaimView = myApps.find((a) => a.id === validClaim.application.id);
    const officerReadCit = await documentsService.getFile(
      officerUser!.id,
      claimView!.citizenshipDocId!,
    );
    const officerReadLand = await documentsService.getFile(
      officerUser!.id,
      claimView!.landCertificateDocId!,
    );
    assert(
      claimView?.citizenshipDocId === f1Cit.id &&
        claimView?.landCertificateDocId === f1Land.id &&
        myClaimView?.citizenshipDocId === f1Cit.id &&
        myClaimView?.landCertificateDocId === f1Land.id &&
        fs.existsSync(officerReadCit.path) &&
        fs.existsSync(officerReadLand.path),
      'Claim Documents and Cleanup: valid claim stores both document ids and officer reads both files',
    );

    // 4. Verified user fails to delete
    let verifiedDeleteBlocked = false;
    try {
      await documentsService.deleteOwn(cdFarmer1.id, f1Cit.id);
    } catch (err) {
      if (
        err instanceof ForbiddenException &&
        err.message.includes('Verified accounts cannot delete documents')
      ) {
        verifiedDeleteBlocked = true;
      }
    }
    assert(
      verifiedDeleteBlocked,
      'Claim Documents and Cleanup: VERIFIED user fails deleting document with ForbiddenException',
    );

    // 5. Deleting a document attached to a pending claim fails (when user is unverified)
    const unverifiedAttachedCit = await documentsService.upload(
      cdUnverifiedFarmer.id,
      DocumentType.CITIZENSHIP,
      {
        buffer: cdPdf,
        originalname: 'attached_cit.pdf',
        mimetype: 'application/pdf',
        size: cdPdf.length,
      },
    );
    const unverifiedUnattachedCit = await documentsService.upload(
      cdUnverifiedFarmer.id,
      DocumentType.CITIZENSHIP,
      {
        buffer: cdPdf,
        originalname: 'unattached_cit.pdf',
        mimetype: 'application/pdf',
        size: cdPdf.length,
      },
    );
    const unattachedRow = await prisma.userDocument.findUnique({
      where: { id: unverifiedUnattachedCit.id },
    });
    const unattachedDiskPath = path.resolve(
      process.cwd(),
      'storage',
      'documents',
      unattachedRow!.storedName,
    );
    const attachedPendingApp = await prisma.subsidyApplication.create({
      data: {
        schemeId: cdScheme.id,
        farmerId: cdUnverifiedFarmer.id,
        requestedUnits: 1,
        citizenshipDocId: unverifiedAttachedCit.id,
        landCertificateDocId: f1Land.id,
        citizenshipDoc: unverifiedAttachedCit.originalName,
        landCertificateDoc: 'land.png',
        landArea: '1 Ropani',
        status: 'PENDING',
      },
    });
    let attachedDeleteBlocked = false;
    try {
      await documentsService.deleteOwn(
        cdUnverifiedFarmer.id,
        unverifiedAttachedCit.id,
      );
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('Document is attached to an active claim')
      ) {
        attachedDeleteBlocked = true;
      }
    }
    assert(
      attachedDeleteBlocked,
      'Claim Documents and Cleanup: deleting document attached to pending claim fails',
    );

    // 6. Deleting an unattached document of an unverified user succeeds and removes file
    await documentsService.deleteOwn(
      cdUnverifiedFarmer.id,
      unverifiedUnattachedCit.id,
    );
    const unattachedExistsAfterDelete = fs.existsSync(unattachedDiskPath);
    const unattachedDbAfterDelete = await prisma.userDocument.findUnique({
      where: { id: unverifiedUnattachedCit.id },
    });
    assert(
      !unattachedExistsAfterDelete && unattachedDbAfterDelete === null,
      'Claim Documents and Cleanup: deleting unattached document of unverified user deletes DB row and disk file',
    );
    await prisma.subsidyApplication.delete({ where: { id: attachedPendingApp.id } });

    // 7. Two pending claims plus one approved claim -> adminSetWard cancels two, restores quota, keeps approved, returns cancelledClaims 2
    const approvedClaim = await subsidiesService.applyForSubsidy(cdFarmer1.id, {
      schemeId: cdScheme.id,
      requestedUnits: 1,
      citizenshipDocId: f1Cit.id,
      landCertificateDocId: f1Land.id,
      landArea: '1 Ropani',
    });
    await subsidiesService.reviewApplication(
      officerUser!.id,
      approvedClaim.application.id,
      { status: 'APPROVED' as any, remarks: 'Approved before move' },
    );
    const secondPendingClaim = await subsidiesService.applyForSubsidy(
      cdFarmer1.id,
      {
        schemeId: cdScheme.id,
        requestedUnits: 2,
        citizenshipDocId: f1Cit.id,
        landCertificateDocId: f1Land.id,
        landArea: '3 Ropani',
      },
    );
    const schemeBeforeMove = await prisma.subsidyScheme.findUnique({
      where: { id: cdScheme.id },
    });
    const setWardRes = await usersService.adminSetWard(
      cdAdmin.id,
      cdFarmer1.id,
      { wardId: ktmWard1!.id },
    );
    const schemeAfterMove = await prisma.subsidyScheme.findUnique({
      where: { id: cdScheme.id },
    });
    const pending1AfterMove = await prisma.subsidyApplication.findUnique({
      where: { id: validClaim.application.id },
    });
    const pending2AfterMove = await prisma.subsidyApplication.findUnique({
      where: { id: secondPendingClaim.application.id },
    });
    const approvedAfterMove = await prisma.subsidyApplication.findUnique({
      where: { id: approvedClaim.application.id },
    });
    assert(
      setWardRes.cancelledClaims === 2 &&
        pending1AfterMove?.status === 'REJECTED' &&
        pending1AfterMove?.rejectionReason ===
          'Registered ward changed. Reapply after the new municipality reviews your documents' &&
        pending2AfterMove?.status === 'REJECTED' &&
        approvedAfterMove?.status === 'APPROVED' &&
        schemeAfterMove!.remainingQuota === schemeBeforeMove!.remainingQuota + 3,
      'Claim Documents and Cleanup: adminSetWard cancels 2 pending claims, restores 3 units of quota, keeps approved untouched, and returns cancelledClaims 2',
    );

      await runDocumentsAndCleanupCPart2(ctx, { cdSeed, cdPdf, cdPng, cdFarmer1, cdFarmer2, cdUnverifiedFarmer, cdAdmin, createdCdAdmin, f1Cit, f1Land, f2Cit, cdScheme, approvedClaim });
}
