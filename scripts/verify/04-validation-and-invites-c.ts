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


export async function runValidationAndInvitesC(ctx: VerifyContext): Promise<void> {
  const {
    app, authService, usersService, documentsService, vendorsService,
    productsService, productImagesService, productsController,
    categoriesService, subsidiesService, geoService, officersService,
    notificationsService, notificationsController, demoOutboxService,
    prisma, requireUserIdByPhone, assert, shared,
  } = ctx;
  const { bmcWard2, bharatpurMunicipality, officerUser, farmerBharatpur, vendorUser, unitBag, testScheme, uploadFarmerClaimDocs, ktmWard1, reflector } = shared;
    // -------------------------------------------------------------------------
    // Geography and Officer Invites
    // -------------------------------------------------------------------------
    console.log('\n--- Geography and Officer Invites ---');
    const mailLogPath = path.resolve(process.cwd(), 'logs', 'mail.log');
    const mailLogExistedBefore = fs.existsSync(mailLogPath);
    const prevMailLogContent = mailLogExistedBefore
      ? fs.readFileSync(mailLogPath, 'utf8')
      : '';

    const geoSeed = Date.now();
    const createdGeoTempUserIds: number[] = [];
    const createdGeoTempInviteIds: number[] = [];

    try {
      // 1. Geo lists return Bagmati, Chitwan, Bharatpur, and sorted wards; missing parent throws NotFoundException
      const provinces = await geoService.getProvinces();
      const bagmatiProv = provinces.find((p) => p.code === 'BAGMATI');
      const districts = bagmatiProv
        ? await geoService.getDistrictsByProvince(bagmatiProv.id)
        : [];
      const chitwanDist = districts.find((d) => d.name === 'Chitwan');
      const chitwanMunis = chitwanDist
        ? await geoService.getMunicipalitiesByDistrict(chitwanDist.id)
        : [];
      const allMunis = await geoService.getAllMunicipalities();
      const bmcFlat = allMunis.find((m) => m.code === 'BMC-01');
      const bmcWardsSorted = bmcFlat
        ? await geoService.getWardsByMunicipality(bmcFlat.id)
        : [];

      const wardsOrdered = bmcWardsSorted.every(
        (w, idx) => idx === 0 || bmcWardsSorted[idx - 1].wardNumber < w.wardNumber,
      );
      const munisSorted = allMunis.every(
        (m, idx) => idx === 0 || allMunis[idx - 1].name.localeCompare(m.name) <= 0,
      );

      let missingProvThrew = false;
      let missingDistThrew = false;
      let missingMuniThrew = false;
      try {
        await geoService.getDistrictsByProvince(999999);
      } catch (e) {
        if (e instanceof NotFoundException) missingProvThrew = true;
      }
      try {
        await geoService.getMunicipalitiesByDistrict(999999);
      } catch (e) {
        if (e instanceof NotFoundException) missingDistThrew = true;
      }
      try {
        await geoService.getWardsByMunicipality(999999);
      } catch (e) {
        if (e instanceof NotFoundException) missingMuniThrew = true;
      }

      assert(
        !!bagmatiProv &&
          !!chitwanDist &&
          chitwanMunis.some((m) => m.code === 'BMC-01') &&
          !!bmcFlat &&
          bmcFlat.districtName === 'Chitwan' &&
          bmcFlat.provinceName === 'Bagmati Province' &&
          munisSorted &&
          bmcWardsSorted.length >= 10 &&
          wardsOrdered &&
          missingProvThrew &&
          missingDistThrew &&
          missingMuniThrew,
        'Geography and Officer Invites: geo lists return Bagmati, Chitwan, Bharatpur, sorted wards, and NotFoundException for missing parents',
      );

      // 2. OFFICER and FARMER fail RolesGuard on createInvite; ADMIN succeeds and DB stores hash only
      const rolesGuard = new RolesGuard(reflector);
      const makeRolesCtx = (role: Role) =>
        ({
          switchToHttp: () => ({
            getRequest: () => ({ user: { id: 1, role } }),
          }),
          getHandler: () => OfficerInvitesController.prototype.createInvite,
          getClass: () => OfficerInvitesController,
        }) as unknown as ExecutionContext;

      let officerGuardBlocked = false;
      let farmerGuardBlocked = false;
      try {
        rolesGuard.canActivate(makeRolesCtx(Role.OFFICER));
      } catch (e) {
        if (e instanceof ForbiddenException) officerGuardBlocked = true;
      }
      try {
        rolesGuard.canActivate(makeRolesCtx(Role.FARMER));
      } catch (e) {
        if (e instanceof ForbiddenException) farmerGuardBlocked = true;
      }

      let geoAdmin = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
      let createdGeoAdmin = false;
      if (!geoAdmin) {
        geoAdmin = await prisma.user.create({
          data: {
            name: 'Geo Invite Temp Admin',
            email: `geo.admin.${geoSeed}@agrosadhan.gov.np`,
            phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
            password: 'hashed_geo_admin_password',
            role: Role.ADMIN,
            verificationStatus: VerificationStatus.VERIFIED,
            isVerified: true,
          },
        });
        createdGeoAdmin = true;
        createdGeoTempUserIds.push(geoAdmin.id);
      }

      const invitedEmail = `invited.officer.${geoSeed}@agrosadhan.gov.np`;
      const createdInvite = await officersService.createInvite(geoAdmin.id, {
        email: invitedEmail,
        municipalityId: bharatpurMunicipality!.id,
        officerPost: 'Agricultural Extension Officer',
      });
      createdGeoTempInviteIds.push(createdInvite.id);

      const dbInviteRow = await prisma.officerInvite.findUnique({
        where: { id: createdInvite.id },
      });
      const listedInvites = await officersService.listInvites();
      const listedMatch = listedInvites.find((i) => i.id === createdInvite.id);
      assert(
        officerGuardBlocked &&
          farmerGuardBlocked &&
          createdInvite.inviteCode.startsWith('MUN-') &&
          createdInvite.inviteCode.length === 16 &&
          !!dbInviteRow &&
          dbInviteRow.codeHash !== createdInvite.inviteCode &&
          dbInviteRow.codeHash.length === 64 &&
          !!listedMatch &&
          listedMatch.status === 'pending' &&
          !('codeHash' in listedMatch) &&
          !('inviteCode' in listedMatch),
        'Geography and Officer Invites: OFFICER/FARMER blocked, ADMIN invite returns plain code once and stores only SHA-256 hash',
      );

      // 3. Invite for an existing email fails with ConflictException
      let existingEmailInviteConflict = false;
      try {
        await officersService.createInvite(geoAdmin.id, {
          email: farmerBharatpur!.email,
          municipalityId: bharatpurMunicipality!.id,
          officerPost: 'Ward Officer',
        });
      } catch (e) {
        if (e instanceof ConflictException) {
          existingEmailInviteConflict = true;
        }
      }
      assert(
        existingEmailInviteConflict,
        'Geography and Officer Invites: invite for existing email fails with ConflictException',
      );

      // 4. Registration rejects wrong email, wrong code, expired invite, and cross-municipality ward with the exact same message
      const expiredTestInvite = await officersService.createInvite(geoAdmin.id, {
        email: `expired.officer.${geoSeed}@agrosadhan.gov.np`,
        municipalityId: bharatpurMunicipality!.id,
        officerPost: 'Crop Inspector',
      });
      createdGeoTempInviteIds.push(expiredTestInvite.id);
      await prisma.officerInvite.update({
        where: { id: expiredTestInvite.id },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });

      const captureInviteErr = async (payload: any) => {
        try {
          await officersService.registerOfficer(payload);
          return '';
        } catch (e: any) {
          return e instanceof BadRequestException ? (e.message as string) : '';
        }
      };

      const wrongEmailErr = await captureInviteErr({
        name: 'Sita Officer',
        email: `wrong.email.${geoSeed}@agrosadhan.gov.np`,
        phone: '9801001122',
        password: 'Password1',
        officerPost: 'Body Post Ignored',
        wardId: bmcWard2!.id,
        inviteCode: createdInvite.inviteCode,
      });
      const wrongCodeErr = await captureInviteErr({
        name: 'Sita Officer',
        email: invitedEmail,
        phone: '9801001123',
        password: 'Password1',
        officerPost: 'Body Post Ignored',
        wardId: bmcWard2!.id,
        inviteCode: 'MUN-FFFFFFFFFFFF',
      });
      const expiredErr = await captureInviteErr({
        name: 'Sita Officer',
        email: `expired.officer.${geoSeed}@agrosadhan.gov.np`,
        phone: '9801001124',
        password: 'Password1',
        officerPost: 'Body Post Ignored',
        wardId: bmcWard2!.id,
        inviteCode: expiredTestInvite.inviteCode,
      });
      const wrongWardErr = await captureInviteErr({
        name: 'Sita Officer',
        email: invitedEmail,
        phone: '9801001125',
        password: 'Password1',
        officerPost: 'Body Post Ignored',
        wardId: ktmWard1!.id,
        inviteCode: createdInvite.inviteCode,
      });

      assert(
        wrongEmailErr === 'Invalid or expired invite' &&
          wrongCodeErr === 'Invalid or expired invite' &&
          expiredErr === 'Invalid or expired invite' &&
          wrongWardErr === 'Invalid or expired invite',
        'Geography and Officer Invites: registration fails with "Invalid or expired invite" for wrong email, wrong code, expired invite, and cross-municipality ward',
      );

      // 5. Valid registration creates OFFICER in the right ward, overrides officerPost from invite, verifies phone, and calls listPendingVerifications
      const regOfficerPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const regOfficerRes = await officersService.registerOfficer({
        name: 'Hari Prasad Officer',
        email: invitedEmail,
        phone: regOfficerPhone,
        password: 'Password1',
        officerPost: 'Spoofed Body Post',
        wardId: bmcWard2!.id,
        inviteCode: `  ${createdInvite.inviteCode.toLowerCase()}  `,
      });
      const regOfficerId = await requireUserIdByPhone(regOfficerPhone);
      createdGeoTempUserIds.push(regOfficerId);

      const verifiedOfficerPhone = await authService.verifyOtp({
        phone: regOfficerPhone,
        token: regOfficerRes.devOtpCode!,
      });
      const pendingUsersSeenByOfficer = await usersService.listPendingVerifications(
        regOfficerId,
      );
      const officerProfileInDb = await prisma.user.findUnique({
        where: { id: regOfficerId },
      });
      assert(
        !('userId' in regOfficerRes) &&
          !('email' in regOfficerRes) &&
          typeof regOfficerRes.devOtpCode === 'string' &&
          regOfficerRes.role === Role.OFFICER &&
          verifiedOfficerPhone.isVerified === true &&
          officerProfileInDb?.verificationStatus === VerificationStatus.VERIFIED &&
          officerProfileInDb?.wardId === bmcWard2!.id &&
          officerProfileInDb?.officerPost === 'Agricultural Extension Officer' &&
          Array.isArray(pendingUsersSeenByOfficer),
        'Geography and Officer Invites: valid registration creates OFFICER with invite officerPost, omits userId/email, verifies phone, and lists pending verifications',
      );

      // 6. Second use of the same code fails
      const secondUseErr = await captureInviteErr({
        name: 'Hari Prasad Officer',
        email: invitedEmail,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'Password1',
        officerPost: 'Post',
        wardId: bmcWard2!.id,
        inviteCode: createdInvite.inviteCode,
      });
      assert(
        secondUseErr === 'Invalid or expired invite',
        'Geography and Officer Invites: reused invite code fails',
      );

      // 7. Two parallel registrations with one invite code yield 1 success and 1 failure
      const raceInviteEmail = `race.officer.${geoSeed}@agrosadhan.gov.np`;
      const raceInvite = await officersService.createInvite(geoAdmin.id, {
        email: raceInviteEmail,
        municipalityId: bharatpurMunicipality!.id,
        officerPost: 'Parallel Test Officer',
      });
      createdGeoTempInviteIds.push(raceInvite.id);

      const raceOfficerPhone1 = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const raceOfficerPhone2 = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const parallelRegResults = await Promise.all([
        officersService
          .registerOfficer({
            name: 'Race Officer One',
            email: raceInviteEmail,
            phone: raceOfficerPhone1,
            password: 'Password1',
            officerPost: 'Ignored',
            wardId: bmcWard2!.id,
            inviteCode: raceInvite.inviteCode,
          })
          .then(async (res) => ({
            ok: true as const,
            userId: await requireUserIdByPhone(res.phone),
          }))
          .catch(() => ({ ok: false as const, userId: 0 })),
        officersService
          .registerOfficer({
            name: 'Race Officer Two',
            email: raceInviteEmail,
            phone: raceOfficerPhone2,
            password: 'Password1',
            officerPost: 'Ignored',
            wardId: bmcWard2!.id,
            inviteCode: raceInvite.inviteCode,
          })
          .then(async (res) => ({
            ok: true as const,
            userId: await requireUserIdByPhone(res.phone),
          }))
          .catch(() => ({ ok: false as const, userId: 0 })),
      ]);

      for (const r of parallelRegResults) {
        if (r.ok && r.userId > 0) createdGeoTempUserIds.push(r.userId);
      }
      const parallelOk = parallelRegResults.filter((r) => r.ok).length;
      const parallelFail = parallelRegResults.filter((r) => !r.ok).length;
      assert(
        parallelOk === 1 && parallelFail === 1,
        'Geography and Officer Invites: two parallel registrations with one code produce 1 success and 1 failure',
      );

      // 8. Revoking unused invite works, revoking used invite throws BadRequestException, revoked invite fails registration
      const revokeTestEmail = `revoke.officer.${geoSeed}@agrosadhan.gov.np`;
      const revokeInvite = await officersService.createInvite(geoAdmin.id, {
        email: revokeTestEmail,
        municipalityId: bharatpurMunicipality!.id,
        officerPost: 'Revoke Test Officer',
      });
      createdGeoTempInviteIds.push(revokeInvite.id);

      const revokedRes = await officersService.revokeInvite(revokeInvite.id);
      const revokedRegErr = await captureInviteErr({
        name: 'Revoked Officer',
        email: revokeTestEmail,
        phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'Password1',
        officerPost: 'Revoke Test Officer',
        wardId: bmcWard2!.id,
        inviteCode: revokeInvite.inviteCode,
      });

      let usedRevokeBlocked = false;
      try {
        await officersService.revokeInvite(createdInvite.id);
      } catch (e) {
        if (
          e instanceof BadRequestException &&
          e.message === 'Invite was already used'
        ) {
          usedRevokeBlocked = true;
        }
      }
      assert(
        !!revokedRes.expiresAt &&
          revokedRegErr === 'Invalid or expired invite' &&
          usedRevokeBlocked,
        'Geography and Officer Invites: unused invite revocation works and blocks registration; used invite revocation throws BadRequestException',
      );

      // 9. GET admin/officers lists the new officer
      const adminOfficers = await officersService.listOfficers();
      const listedNewOfficer = adminOfficers.find(
        (o) => o.email === invitedEmail,
      );
      assert(
        !!listedNewOfficer &&
          listedNewOfficer.wardNumber === 2 &&
          listedNewOfficer.municipality === 'Bharatpur Metropolitan City' &&
          listedNewOfficer.officerPost === 'Agricultural Extension Officer',
        'Geography and Officer Invites: listOfficers includes newly registered officer with wardNumber and municipality',
      );

      // 10. Mail log holds the invite email
      await notificationsService.flush();
      const currentMailLog = fs.existsSync(mailLogPath)
        ? fs.readFileSync(mailLogPath, 'utf8')
        : '';
      assert(
        currentMailLog.includes(`TO: ${invitedEmail}`) &&
          currentMailLog.includes(createdInvite.inviteCode),
        'Geography and Officer Invites: logs/mail.log holds the invite email dispatch',
      );

      // 11. registerOfficer hides devOtpCode under NODE_ENV=development as well as userId and email
      const devCheckInviteEmail = `devcheck.officer.${geoSeed}@agrosadhan.gov.np`;
      const devCheckInvite = await officersService.createInvite(geoAdmin.id, {
        email: devCheckInviteEmail,
        municipalityId: bharatpurMunicipality!.id,
        officerPost: 'Dev Check Officer',
      });
      createdGeoTempInviteIds.push(devCheckInvite.id);
      const devCheckPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
      const geoPrevNodeEnv = process.env.NODE_ENV;
      let devOfficerRes: Record<string, any> = {};
      try {
        process.env.NODE_ENV = 'development';
        devOfficerRes = await officersService.registerOfficer({
          name: 'Dev Check Officer',
          email: devCheckInviteEmail,
          phone: devCheckPhone,
          password: 'Password1',
          officerPost: 'Dev Check Officer',
          wardId: bmcWard2!.id,
          inviteCode: devCheckInvite.inviteCode,
        });
      } finally {
        process.env.NODE_ENV = geoPrevNodeEnv;
      }
      const devOfficerId = await requireUserIdByPhone(devCheckPhone);
      createdGeoTempUserIds.push(devOfficerId);
      assert(
        devOfficerId > 0 &&
          !('devOtpCode' in devOfficerRes) &&
          !('userId' in devOfficerRes) &&
          !('email' in devOfficerRes),
        'Geography and Officer Invites: registerOfficer omits devOtpCode, userId, and email under NODE_ENV=development',
      );
      void createdGeoAdmin;
    } finally {
      await notificationsService.flush();
      if (createdGeoTempInviteIds.length > 0) {
        await prisma.officerInvite.deleteMany({
          where: { id: { in: createdGeoTempInviteIds } },
        });
      }
      if (createdGeoTempUserIds.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: createdGeoTempUserIds } },
        });
      }
      if (mailLogExistedBefore) {
        fs.writeFileSync(mailLogPath, prevMailLogContent, 'utf8');
      } else if (fs.existsSync(mailLogPath)) {
        fs.unlinkSync(mailLogPath);
      }
    }

}
