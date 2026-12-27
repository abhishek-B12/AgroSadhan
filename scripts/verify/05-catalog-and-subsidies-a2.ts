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



export async function runCatalogAndSubsidiesA2Part2(ctx: VerifyContext, locals: Record<string, any>): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, strictValidationPipe } = shared;
  const { cfpSeed, cfpTempUserIds, cfpTempCategoryIds, cfpTempProductIds, cfpRolesGuard, cfpAdmin, asciiCat, cfpVendor1, cfpVendor2, cfpUnverifiedVendor, p1, flagged } = locals;
      // 5. Vendor fails all admin routes (AdminCategoriesController & AdminProductsController)
      const vendorModCtx = (handler: any, cls: any) =>
        ({
          switchToHttp: () => ({
            getRequest: () => ({ user: { id: cfpVendor1.id, role: Role.VENDOR } }),
          }),
          getHandler: () => handler,
          getClass: () => cls,
        }) as unknown as ExecutionContext;
      const adminChecks = [
        [AdminCategoriesController.prototype.createCategory, AdminCategoriesController],
        [AdminCategoriesController.prototype.updateCategory, AdminCategoriesController],
        [AdminCategoriesController.prototype.deleteCategory, AdminCategoriesController],
        [AdminProductsController.prototype.adminFindAll, AdminProductsController],
        [AdminProductsController.prototype.adminFlagProduct, AdminProductsController],
        [AdminProductsController.prototype.adminUnflagProduct, AdminProductsController],
        [AdminProductsController.prototype.adminRemoveProduct, AdminProductsController],
        [AdminProductsController.prototype.adminRemoveVendorFlaggedProducts, AdminProductsController],
      ];
      const allAdminBlockedForVendor = adminChecks.every(([h, c]) => {
        try {
          cfpRolesGuard.canActivate(vendorModCtx(h, c));
          return false;
        } catch (e) {
          return e instanceof ForbiddenException;
        }
      });
      assert(
        allAdminBlockedForVendor,
        'Categories, Flagging and Product Images: VENDOR role is rejected on all admin category and moderation routes',
      );

      // 6. Product creation with imageUrl fails ValidationPipe
      let imageUrlRejected = false;
      try {
        await strictValidationPipe.transform(
          {
            title: 'Valid Product Title',
            description: 'Detailed agricultural implement description.',
            categoryId: asciiCat.id,
            unitId: unitBag!.id,
            price: 1200,
            stockQuantity: 5,
            imageUrl: 'https://evil.example/photo.jpg',
          },
          { type: 'body', metatype: CreateProductDto },
        );
      } catch (e) {
        if (e instanceof BadRequestException) imageUrlRejected = true;
      }
      assert(
        imageUrlRejected,
        'Categories, Flagging and Product Images: CreateProductDto rejects forbidden imageUrl field',
      );

      // 7 & 8 & 9 & 10 & 11. Image uploads (PNG, JPEG, WebP), invalid/oversized/other-vendor/unverified rejections, old-file cleanup, image route headers & 404 traversal, delete cleanup & bulk flagged removal
      const validJpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const validWebp = Buffer.from([
        0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
      ]);

      const upPng = await productImagesService.uploadImage(cfpVendor1.id, p1.id, {
        buffer: validPng,
        originalname: 'photo.png',
        mimetype: 'image/png',
        size: validPng.length,
      });
      const pngFileName = path.basename(upPng.imageUrl!);
      const pngDiskPath = path.resolve(process.cwd(), 'storage', 'product-images', pngFileName);
      const pngExistsAfterFirst = fs.existsSync(pngDiskPath);

      const upJpg = await productImagesService.uploadImage(cfpVendor1.id, p1.id, {
        buffer: validJpg,
        originalname: 'photo.jpg',
        mimetype: 'image/jpeg',
        size: validJpg.length,
      });
      const jpgFileName = path.basename(upJpg.imageUrl!);
      const jpgDiskPath = path.resolve(process.cwd(), 'storage', 'product-images', jpgFileName);
      const pngDeletedAfterSecond = !fs.existsSync(pngDiskPath) && fs.existsSync(jpgDiskPath);

      const upWebp = await productImagesService.uploadImage(cfpVendor1.id, p1.id, {
        buffer: validWebp,
        originalname: 'photo.webp',
        mimetype: 'image/webp',
        size: validWebp.length,
      });
      const webpFileName = path.basename(upWebp.imageUrl!);
      const webpDiskPath = path.resolve(process.cwd(), 'storage', 'product-images', webpFileName);
      const jpgDeletedAfterThird = !fs.existsSync(jpgDiskPath) && fs.existsSync(webpDiskPath);

      let spoofedTextBlocked = false;
      try {
        await productImagesService.uploadImage(cfpVendor1.id, p1.id, {
          buffer: Buffer.from('not really a png'),
          originalname: 'photo.png',
          mimetype: 'image/png',
          size: 16,
        });
      } catch (e) {
        if (e instanceof BadRequestException) spoofedTextBlocked = true;
      }

      const over3Mb = Buffer.alloc(3 * 1024 * 1024 + 1, 0);
      over3Mb[0] = 0xff;
      over3Mb[1] = 0xd8;
      over3Mb[2] = 0xff;
      let over3MbBlocked = false;
      try {
        await productImagesService.uploadImage(cfpVendor1.id, p1.id, {
          buffer: over3Mb,
          originalname: 'huge.jpg',
          mimetype: 'image/jpeg',
          size: over3Mb.length,
        });
      } catch (e) {
        if (e instanceof BadRequestException) over3MbBlocked = true;
      }

      let otherVendorBlocked = false;
      try {
        await productImagesService.uploadImage(cfpVendor2.id, p1.id, {
          buffer: validJpg,
          originalname: 'steal.jpg',
          mimetype: 'image/jpeg',
          size: validJpg.length,
        });
      } catch (e) {
        if (e instanceof ForbiddenException) otherVendorBlocked = true;
      }

      let unverVendorBlocked = false;
      try {
        await productImagesService.uploadImage(cfpUnverifiedVendor.id, p1.id, {
          buffer: validJpg,
          originalname: 'unver.jpg',
          mimetype: 'image/jpeg',
          size: validJpg.length,
        });
      } catch (e) {
        if (e instanceof ForbiddenException) unverVendorBlocked = true;
      }

      assert(
        pngExistsAfterFirst &&
          pngDeletedAfterSecond &&
          jpgDeletedAfterThird &&
          spoofedTextBlocked &&
          over3MbBlocked &&
          otherVendorBlocked &&
          unverVendorBlocked,
        'Categories, Flagging and Product Images: PNG/JPEG/WebP upload, replacement cleanup, spoof/size/ownership/verification checks pass',
      );

      // Stream headers check through ProductsController.getImage + invalid name 404
      const mockHeaders: Record<string, string> = {};
      const chunks: Buffer[] = [];
      await new Promise<void>(async (resolve, reject) => {
        const { Writable } = await import('node:stream');
        const fakeRes = new Writable({
          write(chunk, _enc, cb) {
            chunks.push(Buffer.from(chunk));
            cb();
          },
        }) as any;
        fakeRes.headersSent = false;
        fakeRes.setHeader = (k: string, v: string) => {
          mockHeaders[k.toLowerCase()] = v;
        };
        fakeRes.status = () => ({ end: () => resolve() });
        fakeRes.on('finish', () => resolve());
        fakeRes.on('error', reject);
        await productsController.getImage(webpFileName, fakeRes);
      });

      let traversalRejected = false;
      let badPatternRejected = false;
      try {
        await productImagesService.getImageFile('../../etc/passwd');
      } catch (e) {
        if (e instanceof NotFoundException) traversalRejected = true;
      }
      try {
        await productImagesService.getImageFile('nothex.jpg');
      } catch (e) {
        if (e instanceof NotFoundException) badPatternRejected = true;
      }

      assert(
        Buffer.concat(chunks).equals(validWebp) &&
          mockHeaders['content-type'] === 'image/webp' &&
          mockHeaders['x-content-type-options'] === 'nosniff' &&
          mockHeaders['content-disposition'] === 'inline' &&
          mockHeaders['cache-control'] === 'public, max-age=31536000, immutable' &&
          traversalRejected &&
          badPatternRejected,
        'Categories, Flagging and Product Images: image streaming sets headers & bytes and rejects invalid/traversal names with 404',
      );

      // Deleting p1 removes its stored WebP image
      await productsService.remove(cfpVendor1.id, p1.id);
      const p1ImageDeleted = !fs.existsSync(webpDiskPath);

      // Bulk removal test: vendor1 has 1 flagged (with image) + 1 active; vendor2 has 1 flagged
      const v1Flagged = await productsService.create(cfpVendor1.id, {
        title: `V1 Flagged ${cfpSeed}`,
        description: 'Vendor 1 product to be flagged and bulk removed.',
        categoryId: asciiCat.id,
        unitId: unitBag!.id,
        price: 2100,
        stockQuantity: 4,
      });
      cfpTempProductIds.push(v1Flagged.id);
      const v1FlaggedImg = await productImagesService.uploadImage(cfpVendor1.id, v1Flagged.id, {
        buffer: validPng,
        originalname: 'flagged.png',
        mimetype: 'image/png',
        size: validPng.length,
      });
      const v1FlaggedImgPath = path.resolve(
        process.cwd(),
        'storage',
        'product-images',
        path.basename(v1FlaggedImg.imageUrl!),
      );

      const v1Active = await productsService.create(cfpVendor1.id, {
        title: `V1 Active ${cfpSeed}`,
        description: 'Vendor 1 active product that must stay after bulk removal.',
        categoryId: asciiCat.id,
        unitId: unitBag!.id,
        price: 2200,
        stockQuantity: 6,
      });
      cfpTempProductIds.push(v1Active.id);

      const v2Flagged = await productsService.create(cfpVendor2.id, {
        title: `V2 Flagged ${cfpSeed}`,
        description: 'Vendor 2 flagged product that must stay untouched.',
        categoryId: asciiCat.id,
        unitId: unitBag!.id,
        price: 2300,
        stockQuantity: 3,
      });
      cfpTempProductIds.push(v2Flagged.id);

      await productsService.adminFlagProduct(cfpAdmin.id, v1Flagged.id, {
        reason: 'Policy check',
      });
      await productsService.adminFlagProduct(cfpAdmin.id, v2Flagged.id, {
        reason: 'Policy check 2',
      });

      const adminListFlagged = await productsService.adminFindAll({
        status: 'flagged',
        vendorUserId: cfpVendor1.id,
        page: 1,
        limit: 10,
      });
      const bulkRemoveRes = await productsService.adminRemoveVendorFlaggedProducts(
        cfpAdmin.id,
        cfpVendor1.id,
      );

      const v1ActiveStillThere = !!(await prisma.product.findUnique({ where: { id: v1Active.id } }));
      const v1FlaggedGone = !(await prisma.product.findUnique({ where: { id: v1Flagged.id } }));
      const v2FlaggedStillThere = !!(await prisma.product.findUnique({ where: { id: v2Flagged.id } }));
      const v1FlaggedFileGone = !fs.existsSync(v1FlaggedImgPath);

      assert(
        p1ImageDeleted &&
          adminListFlagged.items.length === 1 &&
          adminListFlagged.items[0].flaggedBy?.id === cfpAdmin.id &&
          bulkRemoveRes.deletedCount === 1 &&
          v1FlaggedGone &&
          v1FlaggedFileGone &&
          v1ActiveStillThere &&
          v2FlaggedStillThere,
        'Categories, Flagging and Product Images: product delete removes image and bulk removal removes only named vendor flagged products',
      );
}
