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


export async function runDocumentsAndCleanupA(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, ktmWard1 } = shared;
    // -------------------------------------------------------------------------
    // Document Upload and Access
    // -------------------------------------------------------------------------
    console.log('\n--- Document Upload and Access ---');
    const docAccSeed = Date.now();
    const pdfMagic = Buffer.from('%PDF-1.4\n%AgroSadhan doc verification\n');
    const pngMagic = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const jpgMagic = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

    const daFarmer1Phone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const daFarmer1Reg = await authService.register({
      name: 'Doc Access Farmer 1',
      email: `da.farmer1.${docAccSeed}@agrosadhan.com`,
      phone: daFarmer1Phone,
      password: 'securePassword123',
      role: Role.FARMER,
      wardId: bmcWard2!.id,
    });
    await authService.verifyOtp({
      phone: daFarmer1Phone,
      token: daFarmer1Reg.devOtpCode!,
    });

    const daFarmer2Phone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const daFarmer2Reg = await authService.register({
      name: 'Doc Access Farmer 2',
      email: `da.farmer2.${docAccSeed}@agrosadhan.com`,
      phone: daFarmer2Phone,
      password: 'securePassword123',
      role: Role.FARMER,
      wardId: bmcWard2!.id,
    });
    await authService.verifyOtp({
      phone: daFarmer2Phone,
      token: daFarmer2Reg.devOtpCode!,
    });

    const daVendorPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    await authService.register({
      name: 'Doc Access Vendor',
      email: `da.vendor.${docAccSeed}@agrosadhan.com`,
      phone: daVendorPhone,
      password: 'securePassword123',
      role: Role.VENDOR,
      wardId: bmcWard2!.id,
      businessName: `Doc Access Agro ${docAccSeed}`,
      panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
      shopAddress: 'Bharatpur-2, Chitwan',
    });
    const daFarmer1Id = await requireUserIdByPhone(daFarmer1Phone);
    const daFarmer2Id = await requireUserIdByPhone(daFarmer2Phone);
    const daVendorId = await requireUserIdByPhone(daVendorPhone);

    const daKtmOfficer = await prisma.user.create({
      data: {
        name: 'Doc Access KTM Officer',
        email: `da.ktmofficer.${docAccSeed}@agrosadhan.gov.np`,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'hashed_ktm_officer_password',
        role: Role.OFFICER,
        verificationStatus: VerificationStatus.VERIFIED,
        isVerified: true,
        wardId: ktmWard1!.id,
      },
    });

    let daAdmin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
    let createdDaAdmin = false;
    if (!daAdmin) {
      daAdmin = await prisma.user.create({
        data: {
          name: 'Doc Access Temp Admin',
          email: `da.admin.${docAccSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_da_admin_password',
          role: Role.ADMIN,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
        },
      });
      createdDaAdmin = true;
    }

    // 10. reviewVerification with VERIFIED fails before documents exist
    let missingDocsReviewBlocked = false;
    try {
      await usersService.reviewVerification(officerUser!.id, daFarmer1Id, {
        status: VerificationStatus.VERIFIED,
      });
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('Required verification documents are missing')
      ) {
        missingDocsReviewBlocked = true;
      }
    }
    assert(
      missingDocsReviewBlocked,
      'Document Upload and Access: reviewVerification(VERIFIED) fails with BadRequestException when documents are missing',
    );

    // 1. Farmer uploads CITIZENSHIP PDF and LAND_CERTIFICATE PNG -> succeed
    const citDoc = await documentsService.upload(
      daFarmer1Id,
      DocumentType.CITIZENSHIP,
      {
        buffer: pdfMagic,
        originalname: 'citizenship.pdf',
        mimetype: 'application/octet-stream',
        size: pdfMagic.length,
      },
    );
    const landDoc = await documentsService.upload(
      daFarmer1Id,
      DocumentType.LAND_CERTIFICATE,
      {
        buffer: pngMagic,
        originalname: 'land_cert.png',
        mimetype: 'image/png',
        size: pngMagic.length,
      },
    );
    assert(
      citDoc.id > 0 &&
        citDoc.type === DocumentType.CITIZENSHIP &&
        landDoc.id > 0 &&
        landDoc.type === DocumentType.LAND_CERTIFICATE,
      'Document Upload and Access: farmer uploads CITIZENSHIP PDF and LAND_CERTIFICATE PNG successfully',
    );

    // reviewVerification now succeeds after both required documents uploaded
    const daVerifiedFarmer = await usersService.reviewVerification(
      officerUser!.id,
      daFarmer1Id,
      { status: VerificationStatus.VERIFIED, notes: 'Documents verified' },
    );
    assert(
      daVerifiedFarmer.verificationStatus === VerificationStatus.VERIFIED,
      'Document Upload and Access: reviewVerification(VERIFIED) succeeds after uploading required documents',
    );

    // 2. Spoofed text buffer as .pdf with application/pdf mimetype fails
    let spoofedPdfBlocked = false;
    try {
      const fakePdf = Buffer.from('Not really a PDF file');
      await documentsService.upload(
        daFarmer2Id,
        DocumentType.CITIZENSHIP,
        {
          buffer: fakePdf,
          originalname: 'fake.pdf',
          mimetype: 'application/pdf',
          size: fakePdf.length,
        },
      );
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('File must be a genuine PDF, JPG or PNG')
      ) {
        spoofedPdfBlocked = true;
      }
    }
    assert(
      spoofedPdfBlocked,
      'Document Upload and Access: plain text buffer masquerading as PDF fails magic-byte check',
    );

    // 3. Buffer over 5 MB fails
    let oversizedBlocked = false;
    try {
      const largeBuf = Buffer.concat([pdfMagic, Buffer.alloc(5 * 1024 * 1024 + 32)]);
      await documentsService.upload(
        daFarmer2Id,
        DocumentType.CITIZENSHIP,
        {
          buffer: largeBuf,
          originalname: 'huge.pdf',
          mimetype: 'application/pdf',
          size: largeBuf.length,
        },
      );
    } catch (err) {
      if (err instanceof BadRequestException) {
        oversizedBlocked = true;
      }
    }
    assert(
      oversizedBlocked,
      'Document Upload and Access: buffer over 5 MB fails BadRequestException',
    );

    // 4. Role mismatches fail
    let farmerBizBlocked = false;
    try {
      await documentsService.upload(
        daFarmer2Id,
        DocumentType.BUSINESS_REGISTRATION,
        {
          buffer: pdfMagic,
          originalname: 'biz.pdf',
          mimetype: 'application/pdf',
          size: pdfMagic.length,
        },
      );
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('Document type does not match your role')
      ) {
        farmerBizBlocked = true;
      }
    }
    let vendorCitBlocked = false;
    try {
      await documentsService.upload(
        daVendorId,
        DocumentType.CITIZENSHIP,
        {
          buffer: pdfMagic,
          originalname: 'cit.pdf',
          mimetype: 'application/pdf',
          size: pdfMagic.length,
        },
      );
    } catch (err) {
      if (
        err instanceof BadRequestException &&
        err.message.includes('Document type does not match your role')
      ) {
        vendorCitBlocked = true;
      }
    }
    assert(
      farmerBizBlocked && vendorCitBlocked,
      'Document Upload and Access: farmer BUSINESS_REGISTRATION and vendor CITIZENSHIP uploads fail',
    );

    // 5. 11th upload for one user fails
    for (let i = 0; i < 10; i++) {
      await documentsService.upload(
        daFarmer2Id,
        DocumentType.CITIZENSHIP,
        {
          buffer: i % 2 === 0 ? pdfMagic : jpgMagic,
          originalname: `doc_${i}.${i % 2 === 0 ? 'pdf' : 'jpg'}`,
          mimetype: i % 2 === 0 ? 'application/pdf' : 'image/jpeg',
          size: i % 2 === 0 ? pdfMagic.length : jpgMagic.length,
        },
      );
    }
    let eleventhBlocked = false;
    try {
      await documentsService.upload(
        daFarmer2Id,
        DocumentType.CITIZENSHIP,
        {
          buffer: pdfMagic,
          originalname: 'doc_11.pdf',
          mimetype: 'application/pdf',
          size: pdfMagic.length,
        },
      );
    } catch (err) {
      if (err instanceof BadRequestException) {
        eleventhBlocked = true;
      }
    }
    assert(
      eleventhBlocked,
      'Document Upload and Access: 11th upload for one user fails with BadRequestException',
    );

    // 6. Bharatpur officer lists and reads Bharatpur farmer files
    const bmcList = await documentsService.listForUser(
      officerUser!.id,
      daFarmer1Id,
    );
    const bmcFile = await documentsService.getFile(officerUser!.id, citDoc.id);
    assert(
      bmcList.length === 2 &&
        bmcFile.mimeType === 'application/pdf' &&
        fs.existsSync(bmcFile.path),
      'Document Upload and Access: Bharatpur officer lists and reads Bharatpur farmer files',
    );

    // 7. Kathmandu officer fails on same list and same file
    let ktmListBlocked = false;
    try {
      await documentsService.listForUser(daKtmOfficer.id, daFarmer1Id);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        ktmListBlocked = true;
      }
    }
    let ktmFileBlocked = false;
    try {
      await documentsService.getFile(daKtmOfficer.id, citDoc.id);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        ktmFileBlocked = true;
      }
    }
    assert(
      ktmListBlocked && ktmFileBlocked,
      'Document Upload and Access: Kathmandu officer fails listing and reading Bharatpur farmer file',
    );

    // 8. Second farmer fails to read first farmer file
    let otherFarmerBlocked = false;
    try {
      await documentsService.getFile(daFarmer2Id, citDoc.id);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        otherFarmerBlocked = true;
      }
    }
    assert(
      otherFarmerBlocked,
      'Document Upload and Access: second farmer fails reading first farmer file',
    );

    // 9. ADMIN reads the file
    const adminFile = await documentsService.getFile(daAdmin.id, citDoc.id);
    assert(
      adminFile.mimeType === 'application/pdf' && fs.existsSync(adminFile.path),
      'Document Upload and Access: ADMIN reads farmer document file successfully',
    );

    // Clean up all Document Upload and Access rows and files on disk
    const daCleanupIds = [
      daFarmer1Id,
      daFarmer2Id,
      daVendorId,
      daKtmOfficer.id,
      ...(createdDaAdmin ? [daAdmin.id] : []),
    ];
    const daDocRows = await prisma.userDocument.findMany({
      where: { userId: { in: daCleanupIds } },
      select: { storedName: true },
    });
    for (const row of daDocRows) {
      fs.rmSync(path.resolve(process.cwd(), 'storage', 'documents', row.storedName), {
        force: true,
      });
    }
    await prisma.user.deleteMany({
      where: { id: { in: daCleanupIds } },
    });
    const leftoverFiles = fs
      .readdirSync(path.resolve(process.cwd(), 'storage', 'documents'))
      .filter((f) => f !== '.gitkeep');
    console.log(
      `  ℹ️  storage/documents leftover files after Document Upload and Access cleanup: ${leftoverFiles.length === 0 ? 'none' : leftoverFiles.join(', ')}`,
    );

}
