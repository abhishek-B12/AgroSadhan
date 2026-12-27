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


export async function runNotificationsAndDemoBPart2(ctx: VerifyContext, locals: Record<string, any>): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, ktmWard1 } = shared;
  const { ndSeed, ndTempUserIds, ndTempAppIds, ndTempProductIds, ndTempInviteIds, ndTempNotifIds, ndTempDocFiles, smsCalls, emailCalls, origProviders, origEnv, origFetch, bmcWard3, unitPiece, regPhone1, ndFarmer1Id, regPhone2, ndFarmer2Id, ndCat, ndWard2Scheme, setSmsFailState } = locals;
      // 6. Product flagging & unflagging notify vendor (reason IN_APP only)
      const ndVendorPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const ndVendor = await prisma.user.create({
        data: {
          name: 'Notif Vendor',
          email: `nd.vendor.${ndSeed}@agrosadhan.com`,
          phone: ndVendorPhone,
          password: 'hashed_nd_vendor_password',
          role: Role.VENDOR,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: true,
          wardId: bmcWard2!.id,
          vendorProfile: {
            create: {
              businessName: `Notif Agro Mart ${ndSeed}`,
              panNumber: `${Math.floor(100000000 + Math.random() * 900000000)}`,
              shopAddress: 'Bharatpur-2, Chitwan',
            },
          },
        },
      });
      ndTempUserIds.push(ndVendor.id);

      let ndAdmin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
      if (!ndAdmin) {
        ndAdmin = await prisma.user.create({
          data: {
            name: 'Notif Temp Admin',
            email: `nd.admin.${ndSeed}@agrosadhan.gov.np`,
            phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
            password: 'hashed_nd_admin_password',
            role: Role.ADMIN,
            verificationStatus: VerificationStatus.VERIFIED,
            isVerified: true,
          },
        });
        ndTempUserIds.push(ndAdmin.id);
      }

      const ndProduct = await productsService.create(ndVendor.id, {
        title: `Drip Irrigation Kit ${ndSeed}`,
        description: 'Complete drip irrigation kit for testing subsidy estimates and moderation alerts.',
        categoryId: ndCat.id,
        unitId: unitPiece!.id,
        price: 10000,
        stockQuantity: 10,
      });
      ndTempProductIds.push(ndProduct.id);

      const flagSecretReason = 'Counterfeit certification sticker XYZ';
      const callsBeforeFlag = smsCalls.length;
      await productsService.adminFlagProduct(ndAdmin.id, ndProduct.id, {
        reason: flagSecretReason,
      });
      await notificationsService.flush();
      const flagSms = smsCalls.slice(callsBeforeFlag).find((c) => c.to === ndVendorPhone);
      const flagInApp = await prisma.notification.findFirst({
        where: {
          userId: ndVendor.id,
          channel: NotificationChannel.IN_APP,
          templateKey: 'product_flagged',
        },
      });
      await productsService.adminUnflagProduct(ndAdmin.id, ndProduct.id);
      await notificationsService.flush();

      assert(
        !!flagSms &&
          !flagSms.text.includes(flagSecretReason) &&
          flagSms.text.endsWith('- AgroSadhan Support') &&
          !!flagInApp &&
          (flagInApp.params as any)?.reason === flagSecretReason,
        'Notifications and Delivery: adminFlagProduct sends vendor SMS without reason and persists reason IN_APP',
      );

      // 7. Officer invite email reaches email provider & no DB row holds invite code
      const ndInviteEmail = `nd.officer.invite.${ndSeed}@agrosadhan.gov.np`;
      const emailCallsBeforeInvite = emailCalls.length;
      const ndInvite = await officersService.createInvite(ndAdmin.id, {
        email: ndInviteEmail,
        municipalityId: bharatpurMunicipality!.id,
        officerPost: 'Notif Test Agronomist',
      });
      ndTempInviteIds.push(ndInvite.id);
      await notificationsService.flush();

      const sentInviteEmail = emailCalls
        .slice(emailCallsBeforeInvite)
        .find((e) => e.to === ndInviteEmail);
      const inviteNotifRows = await prisma.notification.findMany({
        where: { destination: ndInviteEmail, templateKey: 'officer_invite' },
      });
      inviteNotifRows.forEach((r) => ndTempNotifIds.push(r.id));
      assert(
        !!sentInviteEmail &&
          sentInviteEmail.text.includes(ndInvite.inviteCode) &&
          sentInviteEmail.from?.includes('portal@agrosadhan.gov.np') === true &&
          inviteNotifRows.length === 1 &&
          inviteNotifRows[0].status === NotificationStatus.SENT &&
          inviteNotifRows[0].params === null &&
          !JSON.stringify(inviteNotifRows).includes(ndInvite.inviteCode),
        'Notifications and Delivery: officer invite reaches EmailProvider and stores no code in DB row',
      );

      // 8. In-app routes: own list, unread count, markRead, forbidden on another user's notice, markAllRead
      const f1List = await notificationsController.listMine(
        {
          id: ndFarmer1Id,
          email: `nd.farmer1.${ndSeed}@agrosadhan.com`,
          phone: regPhone1,
          role: Role.FARMER,
          name: 'Notification Farmer One',
        },
        { page: 1, limit: 20 },
      );
      const f1UnreadBefore = await notificationsController.getUnreadCount({
        id: ndFarmer1Id,
        email: `nd.farmer1.${ndSeed}@agrosadhan.com`,
        phone: regPhone1,
        role: Role.FARMER,
        name: 'Notification Farmer One',
      });
      const firstNoticeId = f1List.items[0]?.id;
      await notificationsController.markRead(
        {
          id: ndFarmer1Id,
          email: `nd.farmer1.${ndSeed}@agrosadhan.com`,
          phone: regPhone1,
          role: Role.FARMER,
          name: 'Notification Farmer One',
        },
        firstNoticeId,
      );
      const f1UnreadAfterOne = await notificationsController.getUnreadCount({
        id: ndFarmer1Id,
        email: `nd.farmer1.${ndSeed}@agrosadhan.com`,
        phone: regPhone1,
        role: Role.FARMER,
        name: 'Notification Farmer One',
      });
      let otherUserMarkBlocked = false;
      try {
        await notificationsController.markRead(
          {
            id: ndFarmer2Id,
            email: `nd.farmer2.${ndSeed}@agrosadhan.com`,
            phone: regPhone2,
            role: Role.FARMER,
            name: 'Notification Farmer Two',
          },
          firstNoticeId,
        );
      } catch (e) {
        if (e instanceof ForbiddenException) otherUserMarkBlocked = true;
      }
      await notificationsController.markAllRead({
        id: ndFarmer1Id,
        email: `nd.farmer1.${ndSeed}@agrosadhan.com`,
        phone: regPhone1,
        role: Role.FARMER,
        name: 'Notification Farmer One',
      });
      const f1UnreadAfterAll = await notificationsController.getUnreadCount({
        id: ndFarmer1Id,
        email: `nd.farmer1.${ndSeed}@agrosadhan.com`,
        phone: regPhone1,
        role: Role.FARMER,
        name: 'Notification Farmer One',
      });
      assert(
        f1List.items.length >= 2 &&
          f1UnreadBefore.unreadCount === f1List.items.length &&
          f1UnreadAfterOne.unreadCount === f1UnreadBefore.unreadCount - 1 &&
          otherUserMarkBlocked &&
          f1UnreadAfterAll.unreadCount === 0,
        'Notifications and Delivery: in-app routes enforce ownership, unread counts, single markRead, and markAllRead',
      );

      // 8b. Request OTP, unknown phone (no send), resetPassword, account review/revoke/ward + claim_cancelled IN_APP
      const unknownPhoneCalls = smsCalls.length;
      await authService.requestOtp({
        phone: '9800011223',
        type: 'PASSWORD_RESET' as any,
      });
      const unknownSentNothing = smsCalls.length === unknownPhoneCalls;

      const pwdResetReqCalls = smsCalls.length;
      const pwdResetReq = await authService.requestOtp({
        phone: regPhone1,
        type: 'PASSWORD_RESET' as any,
      });
      await authService.resetPassword({
        phone: regPhone1,
        token: (pwdResetReq as any).devOtpCode,
        newPassword: 'NewPassword123',
      });
      await notificationsService.flush();
      const pwdCalls = smsCalls.slice(pwdResetReqCalls);
      const pwdOtpRow = await prisma.notification.findFirst({
        where: { userId: ndFarmer1Id, templateKey: 'otp_password_reset' },
        orderBy: { id: 'desc' },
      });

      const pendingForCancelClaim = await prisma.subsidyApplication.create({
        data: {
          schemeId: ndWard2Scheme.id,
          farmerId: ndFarmer1Id,
          requestedUnits: 1,
          citizenshipDoc: 'nd_cancel_cit.pdf',
          landCertificateDoc: 'nd_cancel_land.pdf',
          landArea: '1 Kattha',
          status: ApplicationStatus.PENDING,
        },
      });
      ndTempAppIds.push(pendingForCancelClaim.id);

      const revokeSecretReason = 'Secret revoke audit note 77';
      const revokeSmsBefore = smsCalls.length;
      await usersService.revokeVerification(ndAdmin.id, ndFarmer1Id, {
        reason: revokeSecretReason,
      });
      await notificationsService.flush();
      const revokeSms = smsCalls.slice(revokeSmsBefore).find((c) => c.to === regPhone1);
      const claimCancelledNotif = await prisma.notification.findFirst({
        where: {
          userId: ndFarmer1Id,
          channel: NotificationChannel.IN_APP,
          templateKey: 'claim_cancelled',
        },
        orderBy: { id: 'desc' },
      });
      const rejNotes = 'Missing land boundary seal 44';
      const rejSmsBefore = smsCalls.length;
      await prisma.user.update({
        where: { id: ndFarmer2Id },
        data: { verificationStatus: VerificationStatus.PENDING_VERIFICATION },
      });
      await usersService.reviewVerification(officerUser!.id, ndFarmer2Id, {
        status: VerificationStatus.REJECTED,
        notes: rejNotes,
      });
      await notificationsService.flush();
      const accRejSms = smsCalls.slice(rejSmsBefore).find((c) => c.to === regPhone2);
      const accRejInApp = await prisma.notification.findFirst({
        where: {
          userId: ndFarmer2Id,
          channel: NotificationChannel.IN_APP,
          templateKey: 'account_rejected',
        },
        orderBy: { id: 'desc' },
      });
      const wardSmsBefore = smsCalls.length;
      await usersService.adminSetWard(ndAdmin.id, ndFarmer2Id, {
        wardId: ktmWard1!.id,
      });
      await notificationsService.flush();
      const wardChangeSms = smsCalls.slice(wardSmsBefore).find((c) => c.to === regPhone2);

      assert(
        unknownSentNothing &&
          pwdCalls.length === 2 &&
          pwdOtpRow?.params === null &&
          pwdCalls[1].text.includes('changed') &&
          pwdCalls[1].text.endsWith('- AgroSadhan Support') &&
          !!revokeSms &&
          !revokeSms.text.includes(revokeSecretReason) &&
          !!claimCancelledNotif &&
          (claimCancelledNotif.params as any)?.applicationId === pendingForCancelClaim.id &&
          !!accRejSms &&
          !accRejSms.text.includes(rejNotes) &&
          accRejSms.text.endsWith('- AgroSadhan Support') &&
          (accRejInApp?.params as any)?.reason === rejNotes &&
          !!wardChangeSms &&
          wardChangeSms.text.endsWith('- AgroSadhan Support'),
        'Notifications and Delivery: requestOtp/resetPassword, revokeVerification, reviewVerification, ward_changed, and claim_cancelled events wire cleanly',
      );

      // 9. Production driver guard throws with log drivers and NODE_ENV=production + SparrowSmsProvider unit test
      process.env.NODE_ENV = 'production';
      process.env.NOTIFY_SMS_DRIVER = 'log';
      process.env.NOTIFY_EMAIL_DRIVER = 'smtp';
      let smsLogProdBlocked = false;
      try {
        notificationsService.assertProductionDrivers();
      } catch (e: any) {
        if (e?.message === 'Production needs real SMS and email drivers') {
          smsLogProdBlocked = true;
        }
      }

      process.env.NOTIFY_SMS_DRIVER = 'sparrow';
      process.env.NOTIFY_EMAIL_DRIVER = 'log';
      let emailLogProdBlocked = false;
      try {
        notificationsService.assertProductionDrivers();
      } catch (e: any) {
        if (e?.message === 'Production needs real SMS and email drivers') {
          emailLogProdBlocked = true;
        }
      }

      process.env.NOTIFY_EMAIL_DRIVER = 'smtp';
      const prodPassDrivers = notificationsService.assertProductionDrivers();

      // Stubbed Sparrow HTTP call validation
      process.env.SPARROW_TOKEN = 'test_sparrow_token_value';
      process.env.SPARROW_FROM = 'AgroSadhan';
      let capturedSparrowUrl = '';
      let capturedSparrowBody = '';
      (global as any).fetch = async (url: string, init: any) => {
        capturedSparrowUrl = url;
        capturedSparrowBody = init?.body || '';
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              count: 1,
              response_code: 200,
              response: '1 messages has been queued for delivery',
            }),
        };
      };
      const sparrowProvider = new SparrowSmsProvider();
      await sparrowProvider.send('9812345678', 'Test Hello - AgroSadhan Support');
      assert(
        smsLogProdBlocked &&
          emailLogProdBlocked &&
          prodPassDrivers.smsDriver === 'sparrow' &&
          prodPassDrivers.emailDriver === 'smtp' &&
          capturedSparrowUrl === 'https://api.sparrowsms.com/v2/sms/' &&
          capturedSparrowBody.includes('token=test_sparrow_token_value') &&
          capturedSparrowBody.includes('from=AgroSadhan') &&
          capturedSparrowBody.includes('to=9812345678'),
        'Notifications and Delivery: production guard rejects log drivers and SparrowSmsProvider formats v2 POST request correctly',
      );

      // 10. Estimates: Ward 2 (60%) and municipality-wide (30%) both appear; wardId for Ward 3 returns only 30%
      const estDto = plainToInstance(QuerySubsidyEstimatesDto, {
        wardId: String(bmcWard3!.id),
      });
      const allEst = await productsController.getSubsidyEstimates(ndProduct.id, {});
      const ward3Est = await productsController.getSubsidyEstimates(
        ndProduct.id,
        estDto,
      );
      assert(
        allEst.estimates.length === 2 &&
          allEst.estimates.some(
            (e) => e.wardNumber === 2 && e.subsidyPercentage === 60,
          ) &&
          allEst.estimates.some(
            (e) => e.wardNumber === null && e.subsidyPercentage === 30,
          ) &&
          ward3Est.estimates.length === 1 &&
          ward3Est.estimates[0].wardNumber === null &&
          ward3Est.estimates[0].subsidyPercentage === 30,
        'Notifications and Delivery: getSubsidyEstimates groups by municipality & ward scope and filters to Ward 3 eligible schemes when wardId is supplied',
      );

      // 11. Unverified officer phone (isVerified=false) fails DocumentsService.listForUser and getFile; ADMIN (isVerified=false) is exempt
      const ndUnverOfficer = await prisma.user.create({
        data: {
          name: 'ND Unverified Officer',
          email: `nd.unver.off.${ndSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_nd_unver_officer_pw',
          role: Role.OFFICER,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: false,
          wardId: bmcWard2!.id,
        },
      });
      ndTempUserIds.push(ndUnverOfficer.id);

      const ndUnverAdmin = await prisma.user.create({
        data: {
          name: 'ND Unverified Admin',
          email: `nd.unver.adm.${ndSeed}@agrosadhan.gov.np`,
          phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
          password: 'hashed_nd_unver_admin_pw',
          role: Role.ADMIN,
          verificationStatus: VerificationStatus.VERIFIED,
          isVerified: false,
        },
      });
      ndTempUserIds.push(ndUnverAdmin.id);

      const pdfBuf = Buffer.from('%PDF-1.4 nd doc');
      const uploadedNdDoc = await documentsService.upload(
        ndFarmer1Id,
        DocumentType.CITIZENSHIP,
        {
          buffer: pdfBuf,
          originalname: 'nd_cit.pdf',
          mimetype: 'application/pdf',
          size: pdfBuf.length,
        },
      );
      const uploadedDocRow = await prisma.userDocument.findUnique({
        where: { id: uploadedNdDoc.id },
      });
      if (uploadedDocRow) {
        ndTempDocFiles.push(uploadedDocRow.storedName);
      }

      let docListBlocked = false;
      try {
        await documentsService.listForUser(ndUnverOfficer.id, ndFarmer1Id);
      } catch (e: any) {
        if (
          e instanceof ForbiddenException &&
          e.message === 'Officer phone number is not verified'
        ) {
          docListBlocked = true;
        }
      }

      let docFileBlocked = false;
      try {
        await documentsService.getFile(ndUnverOfficer.id, uploadedNdDoc.id);
      } catch (e: any) {
        if (
          e instanceof ForbiddenException &&
          e.message === 'Officer phone number is not verified'
        ) {
          docFileBlocked = true;
        }
      }

      const adminDocList = await documentsService.listForUser(
        ndUnverAdmin.id,
        ndFarmer1Id,
      );
      const adminDocFile = await documentsService.getFile(
        ndUnverAdmin.id,
        uploadedNdDoc.id,
      );

      assert(
        docListBlocked &&
          docFileBlocked &&
          adminDocList.length === 1 &&
          fs.existsSync(adminDocFile.path),
        'Notifications and Delivery: unverified OFFICER is blocked on DocumentsService.listForUser and getFile while ADMIN is exempt',
      );
}
