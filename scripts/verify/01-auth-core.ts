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


export async function runAuthCore(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
    // -------------------------------------------------------------------------
    // 1. Auth & Verification Tokens
    // -------------------------------------------------------------------------
    console.log('--- 1. Testing Auth & OTP Verification ---');
    const testEmail = `farmer.test.${Date.now()}@agrosadhan.com`;
    const testPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;

    // Find Bharatpur Ward 2
    const bmcWard2 = await prisma.ward.findFirst({
      where: { wardNumber: 2, municipality: { code: 'BMC-01' } },
    });

    const regResult = await authService.register({
      name: 'Hari Bahadur Shrestha',
      email: testEmail,
      phone: testPhone,
      password: 'securePassword123',
      role: Role.FARMER,
      wardId: bmcWard2?.id,
      citizenshipNumber: '27-01-79-99881',
    });
    const regUserId = await requireUserIdByPhone(testPhone);

    assert(
      !('userId' in regResult) && regUserId > 0,
      'User registration created user record without exposing userId',
    );
    assert(!!regResult.devOtpCode, 'OTP code generated for phone verification');

    // Verify OTP
    const verifyResult = await authService.verifyOtp({
      phone: testPhone,
      token: regResult.devOtpCode!,
    });
    const verifiedPhoneUser = await prisma.user.findUnique({
      where: { id: regUserId },
    });
    assert(
      verifyResult.isVerified === true &&
        verifiedPhoneUser?.isVerified === true &&
        verifiedPhoneUser?.verificationStatus === VerificationStatus.PENDING_VERIFICATION,
      'Phone OTP verified (isVerified = true) while verificationStatus remains PENDING_VERIFICATION',
    );

    // Login
    const loginResult = await authService.login({
      identifier: testEmail,
      password: 'securePassword123',
    });
    assert(!!loginResult.accessToken, 'Login successful with JWT access token returned');
    assert(loginResult.user.role === Role.FARMER, 'User role is correctly set to FARMER');

    // -------------------------------------------------------------------------
    // Registration Role Restriction
    // -------------------------------------------------------------------------
    console.log('\n--- Registration Role Restriction ---');
    const createdRestrictedTestUserIds: number[] = [];
    const runSeed = Date.now();

    let adminBlocked = false;
    try {
      await authService.register({
        name: 'Blocked Admin',
        email: `blocked.admin.${runSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'securePassword123',
        role: Role.ADMIN,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        adminBlocked = true;
      }
    }
    assert(adminBlocked, 'Registration Role Restriction: role ADMIN throws ForbiddenException');

    let officerBlocked = false;
    try {
      await authService.register({
        name: 'Blocked Officer',
        email: `blocked.officer.${runSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'securePassword123',
        role: Role.OFFICER,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        officerBlocked = true;
      }
    }
    assert(officerBlocked, 'Registration Role Restriction: role OFFICER throws ForbiddenException');

    const allowedFarmerPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const farmerReg = await authService.register({
      name: 'Allowed Farmer',
      email: `allowed.farmer.${runSeed}@agrosadhan.com`,
      phone: allowedFarmerPhone,
      password: 'securePassword123',
      role: Role.FARMER,
      wardId: bmcWard2?.id,
    });
    const allowedFarmerId = await requireUserIdByPhone(allowedFarmerPhone);
    createdRestrictedTestUserIds.push(allowedFarmerId);
    assert(
      allowedFarmerId > 0 && farmerReg.role === Role.FARMER,
      'Registration Role Restriction: role FARMER succeeds',
    );

    const allowedVendorPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const vendorReg = await authService.register({
      name: 'Allowed Vendor',
      email: `allowed.vendor.${runSeed}@agrosadhan.com`,
      phone: allowedVendorPhone,
      password: 'securePassword123',
      role: Role.VENDOR,
      wardId: bmcWard2?.id,
      businessName: `AgroSadhan Test Suppliers ${runSeed}`,
      panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
      shopAddress: 'Bharatpur-2, Chitwan',
    });
    const allowedVendorId = await requireUserIdByPhone(allowedVendorPhone);
    createdRestrictedTestUserIds.push(allowedVendorId);
    assert(
      allowedVendorId > 0 && vendorReg.role === Role.VENDOR,
      'Registration Role Restriction: role VENDOR with businessName, panNumber, and shopAddress succeeds',
    );

    // Verify newly registered unverified vendor cannot list commercial products
    const anyCategory = await prisma.category.findFirst();
    const anyUnit = await prisma.measurementUnit.findFirst();
    let unverifiedVendorProductBlocked = false;
    try {
      await productsService.create(allowedVendorId, {
        title: `Unverified Vendor Product ${runSeed}`,
        description: 'Blocked until municipal document review completes',
        categoryId: anyCategory!.id,
        unitId: anyUnit!.id,
        price: 1250,
        stockQuantity: 10,
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        unverifiedVendorProductBlocked = true;
      }
    }
    assert(
      unverifiedVendorProductBlocked,
      'Registration Role Restriction: unverified vendor calling productsService.create throws ForbiddenException',
    );

    if (createdRestrictedTestUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdRestrictedTestUserIds } },
      });
    }

    // -------------------------------------------------------------------------
    // 2. Users & Geographic Hierarchy
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Testing Users & 3NF Geographic Hierarchy ---');
    const profile = await usersService.getProfile(regUserId);
    assert(profile.ward?.wardNumber === 2, 'User profile is linked to Ward 2');
    assert(
      profile.ward?.municipality?.name === 'Bharatpur Metropolitan City',
      'Geographic hierarchy resolves Municipality (Bharatpur)',
    );
    assert(
      profile.ward?.municipality?.district?.province?.name === 'Bagmati Province',
      'Geographic hierarchy resolves Province (Bagmati)',
    );

    // -------------------------------------------------------------------------
    // 3. Vendors & Commercial Marketplace
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Testing Vendors & Commercial Products ---');
    const vendorUser = await prisma.user.findUnique({
      where: { email: 'vendor@agrosadhan.com' },
      include: { vendorProfile: true },
    });
    assert(!!vendorUser?.vendorProfile, 'Vendor profile exists for vendor@agrosadhan.com');

    const vendorDashboard = await vendorsService.getDashboard(vendorUser!.id);
    assert(vendorDashboard.stats.totalProducts > 0, 'Vendor dashboard displays total listed products');

    // Commercial products filtering
    const categorySeeds = await prisma.category.findUnique({ where: { slug: 'seeds' } });
    const seedProducts = await productsService.findAll({
      categoryId: categorySeeds?.id,
    });
    assert(seedProducts.items.length > 0, 'Marketplace successfully filters products by Category (Seeds)');
    assert(
      seedProducts.items.every((p) => p.categoryId === categorySeeds?.id),
      'All returned products belong to Seeds category',
    );

    // -------------------------------------------------------------------------
    // 4. Subsidies & Critical Business Constraints
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Testing Subsidies & Strict Business Logic Constraints ---');
    const officerUser = await prisma.user.findUnique({
      where: { email: 'officer@agrosadhan.gov.np' },
    });
    const bharatpurMunicipality = await prisma.municipality.findUnique({
      where: { code: 'BMC-01' },
    });
    const unitBag = await prisma.measurementUnit.findFirst();

    // Create a targeted test scheme with totalQuota = 3, perFarmerLimit = 2
    const testScheme = await subsidiesService.createScheme(officerUser!.id, {
      title: 'Test Urea Subsidy Grant ' + Date.now(),
      description: 'Controlled quota test scheme for municipal farmers',
      municipalityId: bharatpurMunicipality!.id,
      wardId: undefined, // All wards in Bharatpur
      categoryId: categorySeeds!.id,
      unitId: unitBag!.id,
      subsidyPercentage: 50,
      maxAmount: 2000,
      standardPrice: 1500,
      totalQuota: 3,
      perFarmerLimit: 2,
      fiscalYear: '2081/82',
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: SchemeStatus.ACTIVE,
    });

    assert(testScheme.totalQuota === 3, 'Subsidy scheme created with totalQuota = 3');
    assert(testScheme.remainingQuota === 3, 'Initial remainingQuota equals totalQuota (3)');

    // Helper to upload CITIZENSHIP + LAND_CERTIFICATE docs for a farmer in test blocks
    const testPdfBuf = Buffer.from('%PDF-1.4\n%AgroSadhan verify-api\n');
    const testPngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const createdHelperDocIds: number[] = [];
    const uploadFarmerClaimDocs = async (farmerUserId: number) => {
      const cit = await documentsService.upload(
        farmerUserId,
        DocumentType.CITIZENSHIP,
        {
          buffer: testPdfBuf,
          originalname: `cit_${farmerUserId}.pdf`,
          mimetype: 'application/pdf',
          size: testPdfBuf.length,
        },
      );
      const land = await documentsService.upload(
        farmerUserId,
        DocumentType.LAND_CERTIFICATE,
        {
          buffer: testPngBuf,
          originalname: `land_${farmerUserId}.png`,
          mimetype: 'image/png',
          size: testPngBuf.length,
        },
      );
      createdHelperDocIds.push(cit.id, land.id);
      return { citizenshipDocId: cit.id, landCertificateDocId: land.id };
    };

    // Unverified farmer is blocked from applying before municipal verification
    const unverifiedFarmerDocs = await uploadFarmerClaimDocs(regUserId);
    let unverifiedFarmerBlocked = false;
    try {
      await subsidiesService.applyForSubsidy(regUserId, {
        schemeId: testScheme.id,
        requestedUnits: 1,
        citizenshipDocId: unverifiedFarmerDocs.citizenshipDocId,
        landCertificateDocId: unverifiedFarmerDocs.landCertificateDocId,
        landArea: '1 Bigha',
      });
    } catch (err) {
      if (err instanceof ForbiddenException) {
        unverifiedFarmerBlocked = true;
      }
    }
    assert(
      unverifiedFarmerBlocked,
      'Unverified farmer calling applyForSubsidy throws ForbiddenException before municipal approval',
    );

    // Mark test farmer as municipally VERIFIED for the remaining subsidy flow tests
    await prisma.user.update({
      where: { id: regUserId },
      data: { verificationStatus: VerificationStatus.VERIFIED },
    });

    // Constraint A: Non-resident farmer blocked (Farmer from Kathmandu applying to Bharatpur scheme)
    const ktmFarmer = await prisma.user.findUnique({
      where: { email: 'farmer.ktm@agrosadhan.com' },
      include: { ward: { include: { municipality: true } } },
    });
    const ktmFarmerDocs = await uploadFarmerClaimDocs(ktmFarmer!.id);

    let residencyBlocked = false;
    try {
      await subsidiesService.applyForSubsidy(ktmFarmer!.id, {
        schemeId: testScheme.id,
        requestedUnits: 1,
        citizenshipDocId: ktmFarmerDocs.citizenshipDocId,
        landCertificateDocId: ktmFarmerDocs.landCertificateDocId,
        landArea: '5 Ropani',
      });
    } catch (err: any) {
      if (err.message && err.message.includes('Residency Restriction')) {
        residencyBlocked = true;
      }
    }
    assert(
      residencyBlocked,
      'CONSTRAINT ENFORCED: Farmer from different municipality (Kathmandu) was BLOCKED from Bharatpur scheme',
    );

    // Constraint B: Eligible farmer (Bharatpur) applies for 2 units in atomic transaction
    const appResult1 = await subsidiesService.applyForSubsidy(regUserId, {
      schemeId: testScheme.id,
      requestedUnits: 2,
      citizenshipDocId: unverifiedFarmerDocs.citizenshipDocId,
      landCertificateDocId: unverifiedFarmerDocs.landCertificateDocId,
      landArea: '1 Bigha',
      remarks: 'Application under test run',
    });

    assert(
      appResult1.remainingSchemeQuota === 1,
      'TRANSACTION SUCCESS: Quota safely decremented from 3 to 1 after 2 units applied',
    );

    // Constraint C: Exceeding per-farmer limit blocked
    let perFarmerLimitBlocked = false;
    try {
      await subsidiesService.applyForSubsidy(regUserId, {
        schemeId: testScheme.id,
        requestedUnits: 1, // Already claimed 2, perFarmerLimit is 2
        citizenshipDocId: unverifiedFarmerDocs.citizenshipDocId,
        landCertificateDocId: unverifiedFarmerDocs.landCertificateDocId,
        landArea: '1 Bigha',
      });
    } catch (err: any) {
      if (err.message && err.message.includes('Maximum allowed per farmer')) {
        perFarmerLimitBlocked = true;
      }
    }
    assert(
      perFarmerLimitBlocked,
      'CONSTRAINT ENFORCED: Farmer prevented from exceeding perFarmerLimit (2 units)',
    );

    // Constraint D: Quota exhaustion test
    // Use farmer@agrosadhan.com (also Bharatpur resident) to claim remaining 1 unit
    const farmerBharatpur = await prisma.user.findUnique({
      where: { email: 'farmer@agrosadhan.com' },
    });
    const farmerBharatpurDocs = await uploadFarmerClaimDocs(farmerBharatpur!.id);

    const appResult2 = await subsidiesService.applyForSubsidy(farmerBharatpur!.id, {
      schemeId: testScheme.id,
      requestedUnits: 1,
      citizenshipDocId: farmerBharatpurDocs.citizenshipDocId,
      landCertificateDocId: farmerBharatpurDocs.landCertificateDocId,
      landArea: '2 Kattha',
    });

    assert(
      appResult2.remainingSchemeQuota === 0,
      'TRANSACTION SUCCESS: Remaining quota successfully decremented to 0',
    );

    // Constraint E: Prevent claims when quota reaches zero (farmerBharatpur still has perFarmerLimit room: 1 < 2)
    let zeroQuotaBlocked = false;
    try {
      await subsidiesService.applyForSubsidy(farmerBharatpur!.id, {
        schemeId: testScheme.id,
        requestedUnits: 1,
        citizenshipDocId: farmerBharatpurDocs.citizenshipDocId,
        landCertificateDocId: farmerBharatpurDocs.landCertificateDocId,
        landArea: '1 Kattha',
      });
    } catch (err: any) {
      if (err.message && err.message.includes('Quota Exhausted')) {
        zeroQuotaBlocked = true;
      }
    }
    assert(
      zeroQuotaBlocked,
      'CONSTRAINT ENFORCED: Claims blocked when remaining quota reaches zero',
    );

    // -------------------------------------------------------------------------
    // 5. Officer Review & Quota Restoration on Rejection
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Testing Officer Review & Quota Restoration ---');
    const officerReview = await subsidiesService.reviewApplication(
      officerUser!.id,
      appResult2.application.id,
      {
        status: 'REJECTED' as any,
        rejectionReason: 'Land certificate boundary mismatch',
      },
    );

    assert(officerReview.status === 'REJECTED', 'Application marked as REJECTED');

    // Verify quota restored back to scheme
    const restoredScheme = await prisma.subsidyScheme.findUnique({
      where: { id: testScheme.id },
    });
    assert(
      restoredScheme?.remainingQuota === 1,
      'TRANSACTION SUCCESS: Rejection restored 1 unit back to remainingQuota (now 1)',
    );

    // Clean up test scheme from section 4/5
    await prisma.subsidyApplication.deleteMany({ where: { schemeId: testScheme.id } });
    await prisma.subsidyScheme.delete({ where: { id: testScheme.id } });
    const sec45DocNames = await documentsService.getStoredNamesForUser(regUserId);
    await prisma.user.delete({ where: { id: regUserId } });
    await documentsService.unlinkStoredFiles(sec45DocNames);

  shared.bmcWard2 = bmcWard2;
  shared.bharatpurMunicipality = bharatpurMunicipality;
  shared.officerUser = officerUser;
  shared.farmerBharatpur = farmerBharatpur;
  shared.vendorUser = vendorUser;
  shared.unitBag = unitBag;
  shared.testScheme = testScheme;
  shared.uploadFarmerClaimDocs = uploadFarmerClaimDocs;
  shared.categorySeeds = categorySeeds;
  shared.farmerBharatpurDocs = farmerBharatpurDocs;
  shared.createdHelperDocIds = createdHelperDocIds;

}
