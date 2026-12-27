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



export async function runDocumentsAndCleanupCPart2(ctx: VerifyContext, locals: Record<string, any>): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, categorySeeds } = shared;
  const { cdSeed, cdPdf, cdPng, cdFarmer1, cdFarmer2, cdUnverifiedFarmer, cdAdmin, createdCdAdmin, f1Cit, f1Land, f2Cit, cdScheme, approvedClaim } = locals;
    // 8. revokeVerification on a verified farmer with one pending claim cancels it and restores quota
    await usersService.adminSetWard(cdAdmin.id, cdFarmer1.id, {
      wardId: bmcWard2!.id,
    });
    await prisma.user.update({
      where: { id: cdFarmer1.id },
      data: { verificationStatus: VerificationStatus.VERIFIED, isVerified: true },
    });
    const revokePendingClaim = await subsidiesService.applyForSubsidy(
      cdFarmer1.id,
      {
        schemeId: cdScheme.id,
        requestedUnits: 1,
        citizenshipDocId: f1Cit.id,
        landCertificateDocId: f1Land.id,
        landArea: '1 Ropani',
      },
    );
    const schemeBeforeRevoke = await prisma.subsidyScheme.findUnique({
      where: { id: cdScheme.id },
    });
    const revokeClaimsRes = await usersService.revokeVerification(
      cdAdmin.id,
      cdFarmer1.id,
      { reason: 'Verification revoked during claim test' },
    );
    const schemeAfterRevoke = await prisma.subsidyScheme.findUnique({
      where: { id: cdScheme.id },
    });
    const revokedPendingRow = await prisma.subsidyApplication.findUnique({
      where: { id: revokePendingClaim.application.id },
    });
    const approvedAfterRevoke = await prisma.subsidyApplication.findUnique({
      where: { id: approvedClaim.application.id },
    });
    assert(
      revokeClaimsRes.cancelledClaims === 1 &&
        revokedPendingRow?.status === 'REJECTED' &&
        revokedPendingRow?.rejectionReason ===
          'Account verification was revoked by Central Admin' &&
        approvedAfterRevoke?.status === 'APPROVED' &&
        schemeAfterRevoke!.remainingQuota ===
          schemeBeforeRevoke!.remainingQuota + 1,
      'Claim Documents and Cleanup: revokeVerification cancels pending claim, restores quota, leaves approved untouched, and returns cancelledClaims 1',
    );

    // 9. Officer rejecting a farmer with 1 pending claim cancels claim, restores quota, and returns cancelledClaims 1
    await prisma.user.update({
      where: { id: cdFarmer1.id },
      data: {
        verificationStatus: VerificationStatus.PENDING_VERIFICATION,
        isVerified: true,
      },
    });
    const officerRejPendingClaim = await prisma.subsidyApplication.create({
      data: {
        schemeId: cdScheme.id,
        farmerId: cdFarmer1.id,
        requestedUnits: 2,
        citizenshipDocId: f1Cit.id,
        landCertificateDocId: f1Land.id,
        citizenshipDoc: f1Cit.originalName,
        landCertificateDoc: f1Land.originalName,
        landArea: '1.5 Ropani',
        status: 'PENDING',
      },
    });
    await prisma.subsidyScheme.update({
      where: { id: cdScheme.id },
      data: { remainingQuota: { decrement: 2 } },
    });
    const schemeBeforeOfficerReject = await prisma.subsidyScheme.findUnique({
      where: { id: cdScheme.id },
    });
    const officerRejectFarmerRes = await usersService.reviewVerification(
      officerUser!.id,
      cdFarmer1.id,
      {
        status: VerificationStatus.REJECTED,
        notes: 'Blurred document copy',
      },
    );
    const officerRejAppAfter = await prisma.subsidyApplication.findUnique({
      where: { id: officerRejPendingClaim.id },
    });
    const schemeAfterOfficerReject = await prisma.subsidyScheme.findUnique({
      where: { id: cdScheme.id },
    });
    assert(
      officerRejectFarmerRes.cancelledClaims === 1 &&
        officerRejAppAfter?.status === 'REJECTED' &&
        officerRejAppAfter?.rejectionReason ===
          'Account verification was rejected by the municipal office' &&
        schemeAfterOfficerReject!.remainingQuota ===
          schemeBeforeOfficerReject!.remainingQuota + 2,
      'Claim Documents and Cleanup: officer reviewVerification(REJECTED) on farmer cancels pending claim, restores quota, and returns cancelledClaims 1',
    );

    // 10. reviewApplication(REJECTED) clamps restored remainingQuota at totalQuota
    const clampScheme = await subsidiesService.createScheme(officerUser!.id, {
      title: `Clamp Quota Scheme ${cdSeed}`,
      description: 'Tests LEAST(totalQuota, remainingQuota + units) on reviewApplication',
      municipalityId: bharatpurMunicipality!.id,
      categoryId: categorySeeds!.id,
      unitId: unitBag!.id,
      subsidyPercentage: 40,
      maxAmount: 1500,
      totalQuota: 5,
      perFarmerLimit: 3,
      fiscalYear: '2081/82',
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: SchemeStatus.ACTIVE,
    });
    const clampClaim = await subsidiesService.applyForSubsidy(cdFarmer2.id, {
      schemeId: clampScheme.id,
      requestedUnits: 2,
      citizenshipDocId: f2Cit.id,
      landCertificateDocId: (
        await documentsService.upload(
          cdFarmer2.id,
          DocumentType.LAND_CERTIFICATE,
          {
            buffer: cdPng,
            originalname: 'f2_land.png',
            mimetype: 'image/png',
            size: cdPng.length,
          },
        )
      ).id,
      landArea: '1 Ropani',
    });
    await prisma.subsidyScheme.update({
      where: { id: clampScheme.id },
      data: { remainingQuota: 4 },
    });
    await subsidiesService.reviewApplication(
      officerUser!.id,
      clampClaim.application.id,
      { status: 'REJECTED' as any, rejectionReason: 'Testing quota clamp' },
    );
    const clampSchemeAfter = await prisma.subsidyScheme.findUnique({
      where: { id: clampScheme.id },
    });
    assert(
      clampSchemeAfter?.remainingQuota === 5,
      'Claim Documents and Cleanup: reviewApplication(REJECTED) restores quota clamped to totalQuota without exceeding it',
    );
    await prisma.subsidyApplication.deleteMany({ where: { schemeId: clampScheme.id } });
    await prisma.subsidyScheme.delete({ where: { id: clampScheme.id } });

    // 11. deleteOwn transaction check rejects when a claim attaches before delete runs
    const raceDoc = await documentsService.upload(
      cdUnverifiedFarmer.id,
      DocumentType.CITIZENSHIP,
      {
        buffer: cdPdf,
        originalname: 'tx_race_cit.pdf',
        mimetype: 'application/pdf',
        size: cdPdf.length,
      },
    );
    const raceDocRow = await prisma.userDocument.findUnique({
      where: { id: raceDoc.id },
    });
    const raceDocPath = path.resolve(
      process.cwd(),
      'storage',
      'documents',
      raceDocRow!.storedName,
    );
    const attachedRaceApp = await prisma.subsidyApplication.create({
      data: {
        schemeId: cdScheme.id,
        farmerId: cdUnverifiedFarmer.id,
        requestedUnits: 1,
        citizenshipDocId: raceDoc.id,
        landCertificateDocId: f1Land.id,
        citizenshipDoc: raceDoc.originalName,
        landCertificateDoc: f1Land.originalName,
        landArea: '1 Ropani',
        status: 'PENDING',
      },
    });
    let txDeleteBlocked = false;
    try {
      await documentsService.deleteOwn(cdUnverifiedFarmer.id, raceDoc.id);
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('Document is attached to an active claim')
      ) {
        txDeleteBlocked = true;
      }
    }
    assert(
      txDeleteBlocked &&
        fs.existsSync(raceDocPath) &&
        !!(await prisma.userDocument.findUnique({ where: { id: raceDoc.id } })),
      'Claim Documents and Cleanup: transactional deleteOwn rejects attached claim and preserves DB row and disk file',
    );
    await prisma.subsidyApplication.delete({ where: { id: attachedRaceApp.id } });

    // 12. deleteAccount removes the user's document files from disk
    const f1StoredNames = await documentsService.getStoredNamesForUser(cdFarmer1.id);
    const f1DiskPaths = f1StoredNames.map((n) =>
      path.resolve(process.cwd(), 'storage', 'documents', n),
    );
    await usersService.deleteAccount(cdFarmer1.id, 'CdTestPass123');
    const f1AllRemoved = f1DiskPaths.every((p) => !fs.existsSync(p));
    assert(
      f1DiskPaths.length === 2 && f1AllRemoved,
      'Claim Documents and Cleanup: deleteAccount removes user document files from disk',
    );

    // Clean up remaining Claim Documents and Cleanup records and files
    await prisma.subsidyApplication.deleteMany({ where: { schemeId: cdScheme.id } });
    await prisma.subsidyScheme.delete({ where: { id: cdScheme.id } });
    await prisma.user.delete({ where: { id: cdFarmer2.id } });
    await prisma.user.delete({ where: { id: cdUnverifiedFarmer.id } });
    if (createdCdAdmin) {
      await prisma.user.delete({ where: { id: cdAdmin.id } });
    }
    const cdLeftoverFiles = fs
      .readdirSync(path.resolve(process.cwd(), 'storage', 'documents'))
      .filter((f) => f !== '.gitkeep');
    console.log(
      `  ℹ️  storage/documents leftover files after final cleanup: ${cdLeftoverFiles.length === 0 ? 'none' : cdLeftoverFiles.join(', ')}`,
    );

}
