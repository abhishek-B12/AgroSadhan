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


export async function runValidationAndInvitesA(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, categorySeeds } = shared;
    // -------------------------------------------------------------------------
    // Input Validation and Enumeration
    // -------------------------------------------------------------------------
    console.log('\n--- Input Validation and Enumeration ---');

    // 1. DTO valid and invalid checks + email transform
    const validRegister = plainToInstance(RegisterDto, {
      name: "Sita Kumari-O'Neill",
      email: '  Sita.Test@AgroSadhan.COM  ',
      phone: '9812345670',
      password: 'Password1',
      citizenshipNumber: '27-01/79-123',
      businessName: 'Chitwan Seed House',
      panNumber: '601234567',
      shopAddress: 'Narayangarh Ward 2',
      vendorDescription: 'Authorized agricultural equipment dealer.',
    });
    const validRegErrors = await validate(validRegister);
    assert(
      validRegErrors.length === 0 &&
        validRegister.email === 'sita.test@agrosadhan.com',
      'Input Validation and Enumeration: RegisterDto accepts valid payload and trims/lowercases email',
    );

    const badRegister = plainToInstance(RegisterDto, {
      name: '1',
      email: 'not-an-email',
      phone: '12345',
      password: 'weak',
      citizenshipNumber: 'bad*',
      businessName: 'A',
      panNumber: '12345',
      shopAddress: 'AB',
      vendorDescription: 'x'.repeat(1001),
    });
    const badRegFields = (await validate(badRegister)).map((e) => e.property);
    assert(
      [
        'name',
        'email',
        'phone',
        'password',
        'citizenshipNumber',
        'businessName',
        'panNumber',
        'shopAddress',
        'vendorDescription',
      ].every((f) => badRegFields.includes(f)),
      'Input Validation and Enumeration: RegisterDto rejects invalid values on exact fields',
    );

    const validLogin = plainToInstance(LoginDto, {
      identifier: '  FARMER@AgroSadhan.COM  ',
      password: 'old',
    });
    const badLogin = plainToInstance(LoginDto, {
      identifier: 'a'.repeat(101),
      password: 'p'.repeat(73),
    });
    const badLoginFields = (await validate(badLogin)).map((e) => e.property);
    assert(
      (await validate(validLogin)).length === 0 &&
        validLogin.identifier === 'farmer@agrosadhan.com' &&
        badLoginFields.includes('identifier') &&
        badLoginFields.includes('password'),
      'Input Validation and Enumeration: LoginDto normalizes email identifier without applying password strength rule and enforces max lengths',
    );

    const validReqOtp = plainToInstance(RequestOtpDto, { phone: '9812345670' });
    const badReqOtp = plainToInstance(RequestOtpDto, { phone: '98123' });
    assert(
      (await validate(validReqOtp)).length === 0 &&
        (await validate(badReqOtp)).some((e) => e.property === 'phone'),
      'Input Validation and Enumeration: RequestOtpDto validates 10-digit phone',
    );

    const validVerifyOtp = plainToInstance(VerifyOtpDto, {
      phone: '9812345670',
      token: '123456',
    });
    const badVerifyOtp = plainToInstance(VerifyOtpDto, {
      phone: '98123',
      token: '12ab56',
    });
    const badVerifyFields = (await validate(badVerifyOtp)).map((e) => e.property);
    assert(
      (await validate(validVerifyOtp)).length === 0 &&
        badVerifyFields.includes('phone') &&
        badVerifyFields.includes('token'),
      'Input Validation and Enumeration: VerifyOtpDto validates phone and 6-digit OTP token',
    );

    const validReset = plainToInstance(ResetPasswordDto, {
      phone: '9812345670',
      token: '654321',
      newPassword: 'Password9',
    });
    const badReset = plainToInstance(ResetPasswordDto, {
      phone: '98123',
      token: '65432',
      newPassword: 'lettersonly',
    });
    const badResetFields = (await validate(badReset)).map((e) => e.property);
    assert(
      (await validate(validReset)).length === 0 &&
        badResetFields.includes('phone') &&
        badResetFields.includes('token') &&
        badResetFields.includes('newPassword'),
      'Input Validation and Enumeration: ResetPasswordDto validates phone, token, and password strength',
    );

    const validProfileDto = plainToInstance(UpdateProfileDto, {
      name: 'Ram Bahadur',
      citizenshipNumber: '27-01-75-01234',
    });
    const badProfileDto = plainToInstance(UpdateProfileDto, {
      name: '1',
      citizenshipNumber: 'bad!',
    });
    const badProfileFields = (await validate(badProfileDto)).map((e) => e.property);
    assert(
      (await validate(validProfileDto)).length === 0 &&
        badProfileFields.includes('name') &&
        badProfileFields.includes('citizenshipNumber'),
      'Input Validation and Enumeration: UpdateProfileDto validates name and citizenshipNumber',
    );

    // 2. Pipe factory output structure + nested dotted flattening
    const strictValidationPipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      exceptionFactory: validationExceptionFactory,
    });
    let factoryErrorsPayload: any = null;
    try {
      await strictValidationPipe.transform(
        { email: 'bad', phone: '123', password: 'weak', name: 'A' },
        { type: 'body', metatype: RegisterDto },
      );
    } catch (err) {
      if (err instanceof BadRequestException) {
        factoryErrorsPayload = err.getResponse();
      }
    }
    const nestedErr = new ValidationError();
    nestedErr.property = 'address';
    const childErr = new ValidationError();
    childErr.property = 'wardNumber';
    childErr.constraints = { isInt: 'wardNumber must be an integer' };
    nestedErr.children = [childErr];
    const nestedResp = validationExceptionFactory([nestedErr]).getResponse() as any;
    assert(
      factoryErrorsPayload?.message === 'Validation failed' &&
        factoryErrorsPayload?.error === 'Validation Failed' &&
        Array.isArray(factoryErrorsPayload?.errors?.email) &&
        Array.isArray(factoryErrorsPayload?.errors?.phone) &&
        Array.isArray(factoryErrorsPayload?.errors?.password) &&
        Array.isArray(nestedResp?.errors?.['address.wardNumber']),
      'Input Validation and Enumeration: ValidationPipe exceptionFactory builds field-keyed errors object and dotted nested keys',
    );

    // 3. Enumeration parity for requestOtp, verifyOtp, and resetPassword
    const ivSeed = Date.now();
    const knownPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const unknownPhone = '9800099999';
    await authService.register({
      name: 'Enum Parity Farmer',
      email: `enum.farmer.${ivSeed}@agrosadhan.com`,
      phone: knownPhone,
      password: 'Password1',
      role: Role.FARMER,
      wardId: bmcWard2!.id,
    });
    const knownUserId = await requireUserIdByPhone(knownPhone);
    const reqKnown = await authService.requestOtp({ phone: knownPhone });
    const reqUnknown = await authService.requestOtp({ phone: unknownPhone });
    const knownKeysNoDev = Object.keys(reqKnown)
      .filter((k) => k !== 'devOtpCode')
      .sort();
    const unknownKeys = Object.keys(reqUnknown).sort();
    assert(
      reqKnown.message === reqUnknown.message &&
        JSON.stringify(knownKeysNoDev) === JSON.stringify(unknownKeys) &&
        !('devOtpCode' in reqUnknown),
      'Input Validation and Enumeration: requestOtp returns identical message and non-dev keys for known and unknown phone',
    );

    // Create 3 recent PASSWORD_RESET tokens and confirm 3rd requestOtp gives same success shape and no 4th token
    await authService.requestOtp({
      phone: knownPhone,
      type: 'PASSWORD_RESET' as any,
    });
    await authService.requestOtp({
      phone: knownPhone,
      type: 'PASSWORD_RESET' as any,
    });
    const resetReq3 = await authService.requestOtp({
      phone: knownPhone,
      type: 'PASSWORD_RESET' as any,
    });
    const resetReq4 = await authService.requestOtp({
      phone: knownPhone,
      type: 'PASSWORD_RESET' as any,
    });
    const resetTokenCnt = await prisma.verificationToken.count({
      where: { userId: knownUserId, type: 'PASSWORD_RESET' as any },
    });
    assert(
      resetReq3.message === resetReq4.message &&
        !('devOtpCode' in resetReq4) &&
        resetTokenCnt === 3,
      'Input Validation and Enumeration: requestOtp with 3 recent tokens returns same success shape and creates no 4th token',
    );

    let knownVerifyMsg = '';
    let unknownVerifyMsg = '';
    try {
      await authService.verifyOtp({ phone: knownPhone, token: '000000' });
    } catch (e: any) {
      knownVerifyMsg = e.message;
    }
    try {
      await authService.verifyOtp({ phone: unknownPhone, token: '000000' });
    } catch (e: any) {
      unknownVerifyMsg = e.message;
    }

    let knownResetMsg = '';
    let unknownResetMsg = '';
    try {
      await authService.resetPassword({
        phone: knownPhone,
        token: '000000',
        newPassword: 'Password2',
      });
    } catch (e: any) {
      knownResetMsg = e.message;
    }
    try {
      await authService.resetPassword({
        phone: unknownPhone,
        token: '000000',
        newPassword: 'Password2',
      });
    } catch (e: any) {
      unknownResetMsg = e.message;
    }
    assert(
      knownVerifyMsg !== '' &&
        knownVerifyMsg === unknownVerifyMsg &&
        knownResetMsg !== '' &&
        knownResetMsg === unknownResetMsg,
      'Input Validation and Enumeration: verifyOtp and resetPassword throw identical messages for unknown phone and first wrong code',
    );

    // 4. Parallel applyForSubsidy from one farmer with perFarmerLimit=1 gives 1 ok + 1 fail and remainingQuota drops by 1
    await prisma.user.update({
      where: { id: knownUserId },
      data: { verificationStatus: VerificationStatus.VERIFIED, isVerified: true },
    });
    const ivPdf = Buffer.from('%PDF-1.4\n%iv test\n');
    const ivPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const ivCit = await documentsService.upload(
      knownUserId,
      DocumentType.CITIZENSHIP,
      {
        buffer: ivPdf,
        originalname: 'iv_cit.pdf',
        mimetype: 'application/pdf',
        size: ivPdf.length,
      },
    );
    const ivLand = await documentsService.upload(
      knownUserId,
      DocumentType.LAND_CERTIFICATE,
      {
        buffer: ivPng,
        originalname: 'iv_land.png',
        mimetype: 'image/png',
        size: ivPng.length,
      },
    );
    const ivScheme = await subsidiesService.createScheme(officerUser!.id, {
      title: `Same Farmer Race Scheme ${ivSeed}`,
      description: 'Tests FOR UPDATE farmer lock on perFarmerLimit=1',
      municipalityId: bharatpurMunicipality!.id,
      categoryId: categorySeeds!.id,
      unitId: unitBag!.id,
      subsidyPercentage: 40,
      maxAmount: 2000,
      totalQuota: 5,
      perFarmerLimit: 1,
      fiscalYear: '2081/82',
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: SchemeStatus.ACTIVE,
    });
    const sameFarmerRace = await Promise.all([
      subsidiesService
        .applyForSubsidy(knownUserId, {
          schemeId: ivScheme.id,
          requestedUnits: 1,
          citizenshipDocId: ivCit.id,
          landCertificateDocId: ivLand.id,
          landArea: '1 Ropani',
        })
        .then(() => true)
        .catch(() => false),
      subsidiesService
        .applyForSubsidy(knownUserId, {
          schemeId: ivScheme.id,
          requestedUnits: 1,
          citizenshipDocId: ivCit.id,
          landCertificateDocId: ivLand.id,
          landArea: '1 Ropani',
        })
        .then(() => true)
        .catch(() => false),
    ]);
    const raceSuccesses = sameFarmerRace.filter(Boolean).length;
    const raceFailures = sameFarmerRace.filter((x) => !x).length;
    const ivSchemeAfter = await prisma.subsidyScheme.findUnique({
      where: { id: ivScheme.id },
    });
    assert(
      raceSuccesses === 1 &&
        raceFailures === 1 &&
        ivSchemeAfter?.remainingQuota === 4,
      'Input Validation and Enumeration: parallel applyForSubsidy from same farmer yields 1 success, 1 failure, and remainingQuota drops by 1',
    );

    // 5. Public product queries exclude unverified vendors even with wardId/municipalityId filter
    const unverifiedVendor = await prisma.user.create({
      data: {
        name: 'Unverified Public Check Vendor',
        email: `iv.unver.vendor.${ivSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_iv_vendor_password',
        role: Role.VENDOR,
        verificationStatus: VerificationStatus.PENDING_VERIFICATION,
        isVerified: true,
        wardId: bmcWard2!.id,
        vendorProfile: {
          create: {
            businessName: `Unverified Suppliers ${ivSeed}`,
            panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
            shopAddress: 'Bharatpur-2, Chitwan',
          },
        },
      },
      include: { vendorProfile: true },
    });
    const unverifiedProduct = await prisma.product.create({
      data: {
        vendorProfileId: unverifiedVendor.vendorProfile!.id,
        categoryId: categorySeeds!.id,
        unitId: unitBag!.id,
        title: `Hidden Unverified Seed ${ivSeed}`,
        description: 'Must stay hidden from public findAll and findOne',
        price: 900,
        stockQuantity: 10,
      },
    });
    const verifiedVendor = await prisma.user.create({
      data: {
        name: 'Verified Public Check Vendor',
        email: `iv.ver.vendor.${ivSeed}@agrosadhan.com`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_iv_vendor_password',
        role: Role.VENDOR,
        verificationStatus: VerificationStatus.VERIFIED,
        isVerified: true,
        wardId: bmcWard2!.id,
        vendorProfile: {
          create: {
            businessName: `Verified Suppliers ${ivSeed}`,
            panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
            shopAddress: 'Bharatpur-2, Chitwan',
          },
        },
      },
      include: { vendorProfile: true },
    });
    const verifiedProduct = await prisma.product.create({
      data: {
        vendorProfileId: verifiedVendor.vendorProfile!.id,
        categoryId: categorySeeds!.id,
        unitId: unitBag!.id,
        title: `Visible Verified Seed ${ivSeed}`,
        description: 'Must appear in findAll and findOne',
        price: 950,
        stockQuantity: 10,
      },
    });

    const allWithGeoFilter = await productsService.findAll({
      wardId: bmcWard2!.id,
      municipalityId: bharatpurMunicipality!.id,
      limit: 100,
    });
    const hidesUnverifiedInList = allWithGeoFilter.items.every(
      (p) => p.id !== unverifiedProduct.id,
    );
    const showsVerifiedInList = allWithGeoFilter.items.some(
      (p) => p.id === verifiedProduct.id,
    );
    let unverifiedFindOneBlocked = false;
    try {
      await productsService.findOne(unverifiedProduct.id);
    } catch (err) {
      if (err instanceof NotFoundException) {
        unverifiedFindOneBlocked = true;
      }
    }
    const foundVerifiedProduct = await productsService.findOne(verifiedProduct.id);
    assert(
      hidesUnverifiedInList &&
        showsVerifiedInList &&
        unverifiedFindOneBlocked &&
        foundVerifiedProduct.id === verifiedProduct.id,
      'Input Validation and Enumeration: unverified vendor product excluded from findAll (with ward/municipality filter) and findOne while verified vendor stays visible',
    );

    // Clean up Input Validation and Enumeration records and disk files
    await prisma.product.deleteMany({
      where: { id: { in: [unverifiedProduct.id, verifiedProduct.id] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [unverifiedVendor.id, verifiedVendor.id] } },
    });
    await prisma.subsidyApplication.deleteMany({
      where: { schemeId: ivScheme.id },
    });
    await prisma.subsidyScheme.delete({
      where: { id: ivScheme.id },
    });
    await prisma.user.delete({ where: { id: knownUserId } });
    const ivLeftover = fs
      .readdirSync(path.resolve(process.cwd(), 'storage', 'documents'))
      .filter((f) => f !== '.gitkeep');
    console.log(
      `  ℹ️  storage/documents leftover files after Input Validation cleanup: ${ivLeftover.length === 0 ? 'none' : ivLeftover.join(', ')}`,
    );

  shared.strictValidationPipe = strictValidationPipe;
}
