import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import {
  ApplicationStatus,
  DocumentType,
  Role,
  SchemeStatus,
  VerificationStatus,
} from '@prisma/client';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { AuthService } from '../src/auth/auth.service';
import { VendorsService } from '../src/vendors/vendors.service';
import { UsersService } from '../src/users/users.service';
import { SubsidiesService } from '../src/subsidies/subsidies.service';
import { ProductsService } from '../src/products/products.service';
import { NotificationsService } from '../src/notifications/notifications.service';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  const baseUrl = process.env.DATABASE_URL!;
  const testU = new URL(baseUrl);
  if (!testU.pathname.endsWith('_test')) {
    testU.pathname = '/agrosadhan_test';
    process.env.DATABASE_URL = testU.toString();
  }
  process.env.DEMO_MODE = '1';
  process.env.SMS_DRIVER = 'log';
  process.env.EMAIL_DRIVER = 'log';
  process.env.TRUST_PROXY = '0';

  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0);
  const addr = app.getHttpServer().address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const apiBase = `http://127.0.0.1:${port}/api/v1`;

  const prisma = app.get(PrismaService);
  const authService = app.get(AuthService);
  const vendorsService = app.get(VendorsService);
  const usersService = app.get(UsersService);
  const subsidiesService = app.get(SubsidiesService);
  const productsService = app.get(ProductsService);
  const notificationsService = app.get(NotificationsService);

  const seed = Date.now().toString().slice(-6);
  const createdUserIds: number[] = [];
  const createdSchemeIds: number[] = [];
  let passed = 0;

  try {
    const [bharatpurMun, ktmMun, cat, unit, adminUser] = await Promise.all([
      prisma.municipality.findFirstOrThrow({ where: { name: { contains: 'Bharatpur' } }, include: { wards: true } }),
      prisma.municipality.findFirstOrThrow({ where: { name: { contains: 'Kathmandu' } }, include: { wards: true } }),
      prisma.category.findFirstOrThrow(),
      prisma.measurementUnit.findFirstOrThrow(),
      prisma.user.findFirstOrThrow({ where: { role: Role.ADMIN } }),
    ]);
    const bmcWard = bharatpurMun.wards[0];
    const ktmWard = ktmMun.wards[0];
    const pwdHash = await bcrypt.hash('Api5Pass123', 10);

    // Clear rate limit hits for clean TRUST_PROXY check
    await prisma.rateLimitHit.deleteMany({});

    // Step 0: TRUST_PROXY=0 ignores spoofed X-Forwarded-For
    const statuses: number[] = [];
    for (let i = 1; i <= 11; i++) {
      const r = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': `203.0.113.${i}`,
        },
        body: JSON.stringify({
          identifier: `xff-api5-${seed}@example.com`,
          password: 'WrongPassword1',
        }),
      });
      statuses.push(r.status);
    }
    assert(
      statuses.slice(0, 10).every((s) => s === 401) && statuses[10] === 429,
      `Step 0: expected 10x 401 then 429 with TRUST_PROXY=0, got ${statuses.join(',')}`,
    );
    await prisma.rateLimitHit.deleteMany({});
    passed++;
    console.log('✓ Step 0: TRUST_PROXY=0 ignores spoofed X-Forwarded-For');

    // Step 1: Vendor re-review on PAN/businessName change
    const vUser = await prisma.user.create({
      data: {
        name: 'API5 Vendor',
        email: `api5.vendor.${seed}@example.com`,
        phone: `981${seed}1`.slice(0, 10),
        password: pwdHash,
        role: Role.VENDOR,
        isVerified: true,
        verificationStatus: VerificationStatus.VERIFIED,
        wardId: bmcWard.id,
        vendorProfile: {
          create: {
            businessName: `API5 Shop ${seed}`,
            panNumber: `7${seed}`.padEnd(9, '1').slice(0, 9),
            shopAddress: 'Old Road',
            description: 'Initial desc',
          },
        },
      },
      include: { vendorProfile: true },
    });
    createdUserIds.push(vUser.id);

    // Non-identity change does NOT trigger re-review
    const noTrigger = await vendorsService.updateProfile(vUser.id, {
      shopAddress: 'New Road',
      description: 'Updated desc',
    });
    assert(
      noTrigger.verificationStatus === VerificationStatus.VERIFIED &&
        !noTrigger.reReviewTriggered,
      'Step 1: shopAddress/description change must not trigger re-review',
    );

    // Same identity values do NOT trigger re-review
    const sameTrigger = await vendorsService.updateProfile(vUser.id, {
      businessName: vUser.vendorProfile!.businessName,
      panNumber: vUser.vendorProfile!.panNumber,
    });
    assert(
      sameTrigger.verificationStatus === VerificationStatus.VERIFIED &&
        !sameTrigger.reReviewTriggered,
      'Step 1: re-sending same businessName/PAN must not trigger re-review',
    );

    // Changing businessName DOES trigger re-review
    const existingProd = await prisma.product.create({
      data: {
        vendorProfileId: vUser.vendorProfile!.id,
        categoryId: cat.id,
        unitId: unit.id,
        title: `API5 Visible Listing ${seed}`,
        description: 'Stays visible during vendor re-review',
        price: 150,
        stockQuantity: 10,
      },
    });

    const triggered = await vendorsService.updateProfile(vUser.id, {
      businessName: `API5 Shop Renamed ${seed}`,
    });
    assert(
      triggered.verificationStatus === VerificationStatus.PENDING_VERIFICATION &&
        triggered.reReviewTriggered,
      'Step 1: changing businessName must trigger PENDING_VERIFICATION',
    );
    const vCheck = await prisma.user.findUniqueOrThrow({ where: { id: vUser.id } });
    assert(vCheck.isVerified === true, 'Step 1: phone isVerified stays true');
    assert(
      Boolean(vCheck.verificationNotes?.startsWith('Re-review:')) &&
        Boolean(vCheck.verificationNotes?.toLowerCase().includes('business name')),
      `Step 1: verificationNotes must start with Re-review and name change, got: ${vCheck.verificationNotes}`,
    );

    const pubWhilePending = await productsService.findAll({
      page: 1,
      limit: 20,
      search: `API5 Visible Listing ${seed}`,
    });
    assert(
      !pubWhilePending.items.some((p) => p.id === existingProd.id),
      'Step 1: vendor listing must be hidden publicly while PENDING_VERIFICATION',
    );

    const ownAfterPending = await productsService.findMine(vUser.id, { page: 1, limit: 10 });
    const ownProd = ownAfterPending.items.find((p) => p.id === existingProd.id);
    assert(
      Boolean(ownProd) && ownProd?.hiddenFromBuyers === true && ownAfterPending.hiddenFromBuyers === true,
      'Step 1: vendor listing remains in products/mine with hiddenFromBuyers=true while pending',
    );

    // Upload vendor doc and approve vendor -> listing becomes visible publicly again
    await prisma.userDocument.create({
      data: {
        userId: vUser.id,
        type: DocumentType.BUSINESS_REGISTRATION,
        originalName: 'br.pdf',
        storedName: `br-${seed}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: 120,
      },
    });
    await usersService.reviewVerification(adminUser.id, vUser.id, {
      status: VerificationStatus.VERIFIED,
      notes: 'Approved re-review',
    });
    const pubAfterApprove = await productsService.findAll({
      page: 1,
      limit: 20,
      search: `API5 Visible Listing ${seed}`,
    });
    assert(
      pubAfterApprove.items.some((p) => p.id === existingProd.id),
      'Step 1: vendor listing visible publicly again after officer approval',
    );
    await prisma.product.delete({ where: { id: existingProd.id } });

    // Verify PAN change ALSO triggers re-review with PAN in verificationNotes
    const panTriggered = await vendorsService.updateProfile(vUser.id, {
      panNumber: `8${seed}`.padEnd(9, '2').slice(0, 9),
    });
    assert(
      panTriggered.verificationStatus === VerificationStatus.PENDING_VERIFICATION &&
        panTriggered.reReviewTriggered,
      'Step 1: changing panNumber must trigger PENDING_VERIFICATION',
    );
    const vPanCheck = await prisma.user.findUniqueOrThrow({ where: { id: vUser.id } });
    assert(
      Boolean(vPanCheck.verificationNotes?.startsWith('Re-review:')) &&
        Boolean(vPanCheck.verificationNotes?.toUpperCase().includes('PAN')),
      `Step 1: PAN re-review note missing PAN label: ${vPanCheck.verificationNotes}`,
    );

    const vNotif = await prisma.notification.findFirst({
      where: { userId: vUser.id, templateKey: 'vendor_review_required' },
    });
    assert(Boolean(vNotif), 'Step 1: vendor_review_required in-app notification created');

    let writeBlocked = false;
    try {
      await productsService.create(vUser.id, {
        title: `Blocked ${seed}`,
        description: 'Should fail while pending',
        price: 100,
        stockQuantity: 5,
        categoryId: cat.id,
        unitId: unit.id,
      });
    } catch {
      writeBlocked = true;
    }
    assert(writeBlocked, 'Step 1: product write blocked while vendor is PENDING_VERIFICATION');
    passed++;
    console.log('✓ Step 1: Vendor re-review trigger, no-trigger, notif, and write block');

    // Step 2 & 3: Password change invalidates old JWT; DELETE /users/me checks password
    const secUser = await prisma.user.create({
      data: {
        name: 'API5 Sec User',
        email: `api5.sec.${seed}@example.com`,
        phone: `982${seed}2`.slice(0, 10),
        password: pwdHash,
        role: Role.FARMER,
        isVerified: true,
        verificationStatus: VerificationStatus.UNVERIFIED,
        wardId: bmcWard.id,
      },
    });
    createdUserIds.push(secUser.id);

    const loginBefore = await authService.login({
      identifier: secUser.email,
      password: 'Api5Pass123',
    });
    const oldToken = loginBefore.accessToken;

    let wrongDelBlocked = false;
    try {
      await usersService.deleteAccount(secUser.id, 'WrongPass999');
    } catch (e) {
      wrongDelBlocked = (e as Error).message === 'Invalid credentials provided.';
    }
    assert(wrongDelBlocked, 'Step 2: wrong password on delete returns generic failure');

    let wrongChgBlocked = false;
    try {
      await usersService.changePassword(secUser.id, {
        currentPassword: 'WrongPass999',
        newPassword: 'NewApi5Pass456',
      });
    } catch (e) {
      wrongChgBlocked = (e as Error).message === 'Invalid credentials provided.';
    }
    assert(wrongChgBlocked, 'Step 3: wrong current password on change returns generic failure');

    const changed = await usersService.changePassword(secUser.id, {
      currentPassword: 'Api5Pass123',
      newPassword: 'NewApi5Pass456',
    });
    assert(Boolean(changed.accessToken), 'Step 3: changePassword returns fresh token');

    const oldMe = await fetch(`${apiBase}/users/me`, {
      headers: { Authorization: `Bearer ${oldToken}` },
    });
    assert(oldMe.status === 401, `Step 3: old JWT must be 401 after password change, got ${oldMe.status}`);

    const newMe = await fetch(`${apiBase}/users/me`, {
      headers: { Authorization: `Bearer ${changed.accessToken}` },
    });
    assert(newMe.status === 200, `Step 3: fresh JWT must be 200 after password change, got ${newMe.status}`);

    const smsNotif = await prisma.notification.findFirst({
      where: { userId: secUser.id, templateKey: 'password_changed' },
    });
    assert(Boolean(smsNotif), 'Step 3: password_changed SMS notification recorded');

    // Reset password also invalidates old token
    const otpRec = await prisma.verificationToken.create({
      data: {
        userId: secUser.id,
        token: '654321',
        type: 'PASSWORD_RESET',
        expiresAt: new Date(Date.now() + 600_000),
      },
    });
    await authService.resetPassword({
      phone: secUser.phone,
      token: otpRec.token,
      newPassword: 'ResetApi5Pass789',
    });
    const afterResetMe = await fetch(`${apiBase}/users/me`, {
      headers: { Authorization: `Bearer ${changed.accessToken}` },
    });
    assert(afterResetMe.status === 401, `Step 3: token issued before resetPassword must be 401, got ${afterResetMe.status}`);

    await usersService.deleteAccount(secUser.id, 'ResetApi5Pass789');
    const deletedCheck = await prisma.user.findUnique({ where: { id: secUser.id } });
    assert(deletedCheck === null, 'Step 2: account deleted with correct password');
    passed++;
    console.log('✓ Step 2 & 3: delete password check, changePassword, old JWT 401, fresh JWT 200');

    // Step 4, 5, 6, 7: Officer notifications, rejected->verified, scheme edit, collect voucher
    const [bmcOfficer, ktmOfficer, farmer] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'API5 BMC Officer',
          email: `api5.bmcoff.${seed}@example.com`,
          phone: `983${seed}3`.slice(0, 10),
          password: pwdHash,
          role: Role.OFFICER,
          isVerified: true,
          verificationStatus: VerificationStatus.VERIFIED,
          wardId: bmcWard.id,
          officerPost: 'Officer',
        },
      }),
      prisma.user.create({
        data: {
          name: 'API5 KTM Officer',
          email: `api5.ktmoff.${seed}@example.com`,
          phone: `984${seed}4`.slice(0, 10),
          password: pwdHash,
          role: Role.OFFICER,
          isVerified: true,
          verificationStatus: VerificationStatus.VERIFIED,
          wardId: ktmWard.id,
          officerPost: 'Officer',
        },
      }),
      prisma.user.create({
        data: {
          name: 'API5 Farmer',
          email: `api5.farm.${seed}@example.com`,
          phone: `985${seed}5`.slice(0, 10),
          password: pwdHash,
          role: Role.FARMER,
          isVerified: true,
          verificationStatus: VerificationStatus.REJECTED,
          verificationNotes: 'Blurry scan',
          verifiedAt: new Date(),
          wardId: bmcWard.id,
        },
      }),
    ]);
    createdUserIds.push(bmcOfficer.id, ktmOfficer.id, farmer.id);

    const noDocFarmer = await prisma.user.create({
      data: {
        name: 'API5 NoDoc Farmer',
        email: `api5.nodoc.${seed}@example.com`,
        phone: `986${seed}6`.slice(0, 10),
        password: pwdHash,
        role: Role.FARMER,
        isVerified: true,
        verificationStatus: VerificationStatus.REJECTED,
        verificationNotes: 'Missing docs',
        verifiedAt: new Date(),
        wardId: bmcWard.id,
      },
    });
    createdUserIds.push(noDocFarmer.id);

    let missingDocStatus = 0;
    try {
      await usersService.reviewVerification(bmcOfficer.id, noDocFarmer.id, {
        status: VerificationStatus.VERIFIED,
        notes: 'Should fail without docs',
      });
    } catch (e: any) {
      missingDocStatus = e.status || e.getStatus?.() || 0;
    }
    assert(
      missingDocStatus === 400,
      `Step 2: rejected farmer without both docs must get 400 on approval, got ${missingDocStatus}`,
    );

    const [citDoc, landDoc] = await Promise.all([
      prisma.userDocument.create({
        data: { userId: farmer.id, type: DocumentType.CITIZENSHIP, originalName: 'c.pdf', storedName: `c-${seed}.pdf`, mimeType: 'application/pdf', sizeBytes: 120 },
      }),
      prisma.userDocument.create({
        data: { userId: farmer.id, type: DocumentType.LAND_CERTIFICATE, originalName: 'l.pdf', storedName: `l-${seed}.pdf`, mimeType: 'application/pdf', sizeBytes: 120 },
      }),
    ]);

    // Step 5: rejected list scoped to municipality + reject -> verify
    const bmcRejected = await usersService.listRejectedVerifications(bmcOfficer.id);
    const ktmRejected = await usersService.listRejectedVerifications(ktmOfficer.id);
    const adminRejected = await usersService.listRejectedVerifications(adminUser.id, bharatpurMun.id);
    assert(bmcRejected.some((u) => u.id === farmer.id), 'Step 5: BMC officer sees rejected farmer');
    assert(!ktmRejected.some((u) => u.id === farmer.id), 'Step 5: KTM officer does not see BMC rejected farmer');
    assert(adminRejected.some((u) => u.id === farmer.id), 'Step 5: Admin filter finds rejected farmer');

    const adminPendingBmc = await usersService.listPendingVerifications(adminUser.id, bharatpurMun.id);
    assert(adminPendingBmc.some((u) => u.id === vUser.id), 'Step 5: Admin pending filter includes BMC vendor');

    await usersService.reviewVerification(bmcOfficer.id, farmer.id, {
      status: VerificationStatus.VERIFIED,
      notes: 'Clear scan uploaded',
    });
    const fAfter = await prisma.user.findUniqueOrThrow({ where: { id: farmer.id } });
    assert(fAfter.verificationStatus === VerificationStatus.VERIFIED, 'Step 5: REJECTED -> VERIFIED succeeded');
    passed++;
    console.log('✓ Step 5: Rejected list scope, admin municipalityId filter, and REJECTED->VERIFIED');

    // Step 6: Scheme edits before applications
    const tomorrow = new Date(Date.now() + 86_400_000 * 5).toISOString();
    const scheme = await subsidiesService.createScheme(bmcOfficer.id, {
      title: `API5 Scheme ${seed}`,
      description: 'Initial desc',
      municipalityId: bharatpurMun.id,
      categoryId: cat.id,
      unitId: unit.id,
      subsidyPercentage: 25,
      maxAmount: 5000,
      totalQuota: 10,
      perFarmerLimit: 5,
      fiscalYear: '2083/84',
      deadline: tomorrow,
      status: SchemeStatus.ACTIVE,
    });
    createdSchemeIds.push(scheme.id);

    const editedBefore = await subsidiesService.updateScheme(bmcOfficer.id, scheme.id, {
      subsidyPercentage: 30,
      totalQuota: 12,
    });
    assert(
      Number(editedBefore.subsidyPercentage) === 30 &&
        editedBefore.totalQuota === 12 &&
        editedBefore.remainingQuota === 12,
      'Step 6: rate and quota editable before applications exist',
    );

    // Step 4: Submit claim -> BMC officer notified, KTM officer NOT notified
    const applied = await subsidiesService.applyForSubsidy(farmer.id, {
      schemeId: scheme.id,
      requestedUnits: 4,
      citizenshipDocId: citDoc.id,
      landCertificateDocId: landDoc.id,
      landArea: '2 ropani',
    });
    const bmcClaimNotif = await prisma.notification.findFirst({
      where: { userId: bmcOfficer.id, templateKey: 'claim_submitted' },
    });
    const ktmClaimNotif = await prisma.notification.findFirst({
      where: { userId: ktmOfficer.id, templateKey: 'claim_submitted' },
    });
    assert(Boolean(bmcClaimNotif) && !ktmClaimNotif, 'Step 4: only scheme municipality officer notified');

    // Step 2: Failed notification never blocks a claim
    const origNotify = notificationsService.notify.bind(notificationsService);
    const notifFailFarmer = await prisma.user.create({
      data: {
        name: 'API5 NotifFail Farmer',
        email: `api5.nfail.${seed}@example.com`,
        phone: `987${seed}7`.slice(0, 10),
        password: pwdHash,
        role: Role.FARMER,
        isVerified: true,
        verificationStatus: VerificationStatus.VERIFIED,
        wardId: bmcWard.id,
      },
    });
    createdUserIds.push(notifFailFarmer.id);
    const [nfCit, nfLand] = await Promise.all([
      prisma.userDocument.create({
        data: { userId: notifFailFarmer.id, type: DocumentType.CITIZENSHIP, originalName: 'nfc.pdf', storedName: `nfc-${seed}.pdf`, mimeType: 'application/pdf', sizeBytes: 120 },
      }),
      prisma.userDocument.create({
        data: { userId: notifFailFarmer.id, type: DocumentType.LAND_CERTIFICATE, originalName: 'nfl.pdf', storedName: `nfl-${seed}.pdf`, mimeType: 'application/pdf', sizeBytes: 120 },
      }),
    ]);
    const quotaBeforeFail = (await prisma.subsidyScheme.findUniqueOrThrow({ where: { id: scheme.id } })).remainingQuota;
    (notificationsService as any).notify = async () => {
      throw new Error('Simulated notification provider failure');
    };
    let rejectedClaimId = 0;
    try {
      const resFailNotif = await subsidiesService.applyForSubsidy(notifFailFarmer.id, {
        schemeId: scheme.id,
        requestedUnits: 2,
        citizenshipDocId: nfCit.id,
        landCertificateDocId: nfLand.id,
        landArea: '1 ropani',
      });
      rejectedClaimId = resFailNotif.application.id;
    } finally {
      (notificationsService as any).notify = origNotify;
    }
    const persistedFailNotifClaim = await prisma.subsidyApplication.findUnique({ where: { id: rejectedClaimId } });
    const quotaAfterFail = (await prisma.subsidyScheme.findUniqueOrThrow({ where: { id: scheme.id } })).remainingQuota;
    assert(
      Boolean(persistedFailNotifClaim) && quotaAfterFail === quotaBeforeFail - 2,
      `Step 2: failed notification must not block claim (quota ${quotaBeforeFail} -> ${quotaAfterFail})`,
    );
    passed++;
    console.log('✓ Step 4: Officer claim_submitted notification scoped + failed notification non-blocking');

    // Step 6: After application, quota raises delta, floor blocks < claimed (6), rate change blocked
    const raised = await subsidiesService.updateScheme(bmcOfficer.id, scheme.id, {
      totalQuota: 15,
    });
    assert(raised.totalQuota === 15 && raised.remainingQuota === 9, 'Step 6: raising totalQuota adds delta to remainingQuota');

    let floorBlocked = false;
    try {
      await subsidiesService.updateScheme(bmcOfficer.id, scheme.id, { totalQuota: 5 });
    } catch {
      floorBlocked = true;
    }
    assert(floorBlocked, 'Step 6: totalQuota below claimed units (6) refused');

    let rateBlocked = false;
    try {
      await subsidiesService.updateScheme(bmcOfficer.id, scheme.id, { subsidyPercentage: 40 });
    } catch {
      rateBlocked = true;
    }
    assert(rateBlocked, 'Step 6: locked field change refused after applications exist');
    passed++;
    console.log('✓ Step 6: Scheme edit rules, quota delta/floor, and locked fields');

    // Step 7: Collect voucher refused on pending and rejected, works once on approved, 409 on second call
    let pendingCollectBlocked = false;
    try {
      await subsidiesService.collectVoucher(bmcOfficer.id, applied.application.id);
    } catch {
      pendingCollectBlocked = true;
    }
    assert(pendingCollectBlocked, 'Step 7: collect refused on PENDING claim');

    await subsidiesService.reviewApplication(bmcOfficer.id, rejectedClaimId, {
      status: ApplicationStatus.REJECTED,
      rejectionReason: 'Incomplete land record',
    });
    let rejectedCollectBlocked = false;
    try {
      await subsidiesService.collectVoucher(bmcOfficer.id, rejectedClaimId);
    } catch {
      rejectedCollectBlocked = true;
    }
    assert(rejectedCollectBlocked, 'Step 7: collect refused on REJECTED claim');

    await subsidiesService.reviewApplication(bmcOfficer.id, applied.application.id, {
      status: ApplicationStatus.APPROVED,
    });
    const collected = await subsidiesService.collectVoucher(bmcOfficer.id, applied.application.id);
    assert(
      collected.collected === true &&
        Boolean(collected.collectedAt) &&
        collected.collectedByName === bmcOfficer.name,
      'Step 7: approved claim marked collected with officer name and date',
    );

    const farmerCollectNotif = await prisma.notification.findFirst({
      where: { userId: farmer.id, templateKey: 'voucher_collected' },
    });
    assert(Boolean(farmerCollectNotif), 'Step 7: voucher_collected farmer notification created');

    let doubleCollectStatus = 0;
    try {
      await subsidiesService.collectVoucher(bmcOfficer.id, applied.application.id);
    } catch (e: any) {
      doubleCollectStatus = e.status || e.getStatus?.() || 0;
    }
    assert(doubleCollectStatus === 409, `Step 7: double collect must return 409, got ${doubleCollectStatus}`);
    passed++;
    console.log('✓ Step 7: Voucher collect refused on pending, works once, 409 on second call');

    console.log(`\nALL ${passed}/${passed} API-5 CHECK GROUPS PASSED!`);
  } finally {
    await prisma.notification.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
    await prisma.subsidyApplication.deleteMany({
      where: { schemeId: { in: createdSchemeIds } },
    });
    await prisma.subsidyScheme.deleteMany({
      where: { id: { in: createdSchemeIds } },
    });
    await prisma.userDocument.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
    await prisma.rateLimitHit.deleteMany({});
    await app.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
