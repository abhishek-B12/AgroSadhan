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


import { runCatalogAndSubsidiesA2Part2 } from './05-catalog-and-subsidies-a2';

export async function runCatalogAndSubsidiesA(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, categorySeeds, reflector } = shared;
    // -------------------------------------------------------------------------
    // Categories, Flagging and Product Images
    // -------------------------------------------------------------------------
    console.log('\n--- Categories, Flagging and Product Images ---');
    const cfpSeed = Date.now();
    const cfpTempUserIds: number[] = [];
    const cfpTempCategoryIds: number[] = [];
    const cfpTempProductIds: number[] = [];

    try {
      // 1. Public category list sorted by name + unit list returns five units
      const publicCategories = await categoriesService.getCategories();
      const categoriesSorted = publicCategories.every(
        (c, idx) => idx === 0 || publicCategories[idx - 1].name.localeCompare(c.name) <= 0,
      );
      const publicUnits = await categoriesService.getUnits();
      assert(
        publicCategories.length >= 4 &&
          categoriesSorted &&
          publicUnits.length === 5,
        'Categories, Flagging and Product Images: public categories sorted by name and units returns 5 units',
      );

      // 2. FARMER and OFFICER fail RolesGuard on createCategory; ADMIN creates ASCII & Nepali categories, duplicate throws ConflictException
      const cfpRolesGuard = new RolesGuard(reflector);
      const makeCatRolesCtx = (role: Role) =>
        ({
          switchToHttp: () => ({
            getRequest: () => ({ user: { id: 1, role } }),
          }),
          getHandler: () => AdminCategoriesController.prototype.createCategory,
          getClass: () => AdminCategoriesController,
        }) as unknown as ExecutionContext;

      let farmerCatBlocked = false;
      let officerCatBlocked = false;
      try {
        cfpRolesGuard.canActivate(makeCatRolesCtx(Role.FARMER));
      } catch (e) {
        if (e instanceof ForbiddenException) farmerCatBlocked = true;
      }
      try {
        cfpRolesGuard.canActivate(makeCatRolesCtx(Role.OFFICER));
      } catch (e) {
        if (e instanceof ForbiddenException) officerCatBlocked = true;
      }

      let cfpAdmin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
      if (!cfpAdmin) {
        cfpAdmin = await prisma.user.create({
          data: {
            name: 'CFP Temp Admin',
            email: `cfp.admin.${cfpSeed}@agrosadhan.gov.np`,
            phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
            password: 'hashed_cfp_admin_password',
            role: Role.ADMIN,
            verificationStatus: VerificationStatus.VERIFIED,
            isVerified: true,
          },
        });
        cfpTempUserIds.push(cfpAdmin.id);
      }

      const asciiCatName = `Solar Dryers ${cfpSeed}`;
      const asciiCat = await categoriesService.createCategory(cfpAdmin.id, {
        name: asciiCatName,
        description: 'Solar crop dryers and dehydrators',
        icon: 'fa-sun',
      });
      cfpTempCategoryIds.push(asciiCat.id);

      let dupCatConflict = false;
      try {
        await categoriesService.createCategory(cfpAdmin.id, {
          name: asciiCatName,
        });
      } catch (e) {
        if (e instanceof ConflictException) dupCatConflict = true;
      }

      const nepaliCat = await categoriesService.createCategory(cfpAdmin.id, {
        name: `कृषि औजार ${cfpSeed}`,
      });
      cfpTempCategoryIds.push(nepaliCat.id);

      assert(
        farmerCatBlocked &&
          officerCatBlocked &&
          asciiCat.slug === `solar-dryers-${cfpSeed}` &&
          dupCatConflict &&
          /^category-[a-f0-9]{6}$/.test(nepaliCat.slug),
        'Categories, Flagging and Product Images: role gate, ASCII/Nepali slug generation, and duplicate ConflictException work',
      );

      // 3. Deleting category with products fails naming both counts; deleting empty category works
      let linkedCatDeleteMsg = '';
      try {
        await categoriesService.deleteCategory(cfpAdmin.id, categorySeeds!.id);
      } catch (e: any) {
        if (e instanceof BadRequestException) linkedCatDeleteMsg = e.message;
      }
      const deleteEmptyCat = await categoriesService.deleteCategory(
        cfpAdmin.id,
        nepaliCat.id,
      );
      const nepaliStillExists = await prisma.category.findUnique({
        where: { id: nepaliCat.id },
      });
      assert(
        /\d+ products?/.test(linkedCatDeleteMsg) &&
          /\d+ schemes?/.test(linkedCatDeleteMsg) &&
          !!deleteEmptyCat.message &&
          !nepaliStillExists,
        'Categories, Flagging and Product Images: deleting linked category reports counts and deleting empty category succeeds',
      );

      // 4. Create verified vendors + products, test flagging, products/mine, vendor update preserving flag, double-flag error, and unflagging
      const cfpVendor1 = await prisma.user.create({
        data: {
          name: 'CFP Verified Vendor 1',
          email: `cfp.vendor1.${cfpSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_cfp_vendor1_password',
          role: Role.VENDOR,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: bmcWard2!.id,
          vendorProfile: {
            create: {
              businessName: `CFP Agro 1 ${cfpSeed}`,
              panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
              shopAddress: 'Bharatpur-2, Chitwan',
            },
          },
        },
        include: { vendorProfile: true },
      });
      cfpTempUserIds.push(cfpVendor1.id);

      const cfpVendor2 = await prisma.user.create({
        data: {
          name: 'CFP Verified Vendor 2',
          email: `cfp.vendor2.${cfpSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_cfp_vendor2_password',
          role: Role.VENDOR,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: bmcWard2!.id,
          vendorProfile: {
            create: {
              businessName: `CFP Agro 2 ${cfpSeed}`,
              panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
              shopAddress: 'Bharatpur-3, Chitwan',
            },
          },
        },
        include: { vendorProfile: true },
      });
      cfpTempUserIds.push(cfpVendor2.id);

      const cfpUnverifiedVendor = await prisma.user.create({
        data: {
          name: 'CFP Unverified Vendor',
          email: `cfp.unver.${cfpSeed}@agrosadhan.com`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_cfp_unver_password',
          role: Role.VENDOR,
          verificationStatus: VerificationStatus.PENDING_VERIFICATION,
          isVerified: true,
          wardId: bmcWard2!.id,
          vendorProfile: {
            create: {
              businessName: `CFP Unver ${cfpSeed}`,
              panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
              shopAddress: 'Bharatpur-4, Chitwan',
            },
          },
        },
        include: { vendorProfile: true },
      });
      cfpTempUserIds.push(cfpUnverifiedVendor.id);

      const p1 = await productsService.create(cfpVendor1.id, {
        title: `Electric Chaff Cutter ${cfpSeed}`,
        description: 'Heavy duty electric chaff cutter for dairy fodder preparation.',
        categoryId: asciiCat.id,
        unitId: unitBag!.id,
        price: 15000,
        stockQuantity: 8,
      });
      cfpTempProductIds.push(p1.id);

      const flagged = await productsService.adminFlagProduct(cfpAdmin.id, p1.id, {
        reason: 'Misleading horsepower specification',
      });
      const publicListAfterFlag = await productsService.findAll({
        categoryId: asciiCat.id,
        limit: 50,
      });
      let findOneBlockedWhenFlagged = false;
      try {
        await productsService.findOne(p1.id);
      } catch (e) {
        if (e instanceof NotFoundException) findOneBlockedWhenFlagged = true;
      }

      const mineAfterFlag = await productsService.findMine(cfpVendor1.id, {
        page: 1,
        limit: 20,
      });
      const mineItem = mineAfterFlag.items.find((x) => x.id === p1.id);

      await productsService.update(cfpVendor1.id, p1.id, {
        price: 15500,
      });
      const afterVendorUpdate = await prisma.product.findUnique({
        where: { id: p1.id },
      });

      let doubleFlagBlocked = false;
      try {
        await productsService.adminFlagProduct(cfpAdmin.id, p1.id, {
          reason: 'Second flag',
        });
      } catch (e) {
        if (
          e instanceof BadRequestException &&
          e.message === 'Product is already flagged'
        ) {
          doubleFlagBlocked = true;
        }
      }

      await productsService.adminUnflagProduct(cfpAdmin.id, p1.id);
      const publicAfterUnflag = await productsService.findOne(p1.id);

      assert(
        flagged.isFlagged === true &&
          publicListAfterFlag.items.every((x) => x.id !== p1.id) &&
          findOneBlockedWhenFlagged &&
          mineItem?.isFlagged === true &&
          mineItem?.flagReason === 'Misleading horsepower specification' &&
          afterVendorUpdate?.isFlagged === true &&
          afterVendorUpdate?.flagReason === 'Misleading horsepower specification' &&
          doubleFlagBlocked &&
          publicAfterUnflag.id === p1.id,
        'Categories, Flagging and Product Images: flag hides product, products/mine exposes reason, vendor update preserves flag, double-flag blocked, unflag restores',
      );

      await runCatalogAndSubsidiesA2Part2(ctx, { cfpSeed, cfpTempUserIds, cfpTempCategoryIds, cfpTempProductIds, cfpRolesGuard, cfpAdmin, asciiCat, cfpVendor1, cfpVendor2, cfpUnverifiedVendor, p1, flagged });
    } finally {
      if (cfpTempProductIds.length > 0) {
        await prisma.product.deleteMany({
          where: { id: { in: cfpTempProductIds } },
        });
      }
      if (cfpTempCategoryIds.length > 0) {
        await prisma.category.deleteMany({
          where: { id: { in: cfpTempCategoryIds } },
        });
      }
      if (cfpTempUserIds.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: cfpTempUserIds } },
        });
      }
      const leftoverProdImages = fs
        .readdirSync(path.resolve(process.cwd(), 'storage', 'product-images'))
        .filter((f) => f !== '.gitkeep');
      console.log(
        `  ℹ️  storage/product-images leftover files after cleanup: ${leftoverProdImages.length === 0 ? 'none' : leftoverProdImages.join(', ')}`,
      );
    }
}
