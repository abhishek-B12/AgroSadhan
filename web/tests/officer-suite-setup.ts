import { expect, type APIRequestContext } from '@playwright/test';
import { buildVoucherCode } from '../src/lib/officer-normalizers';
import {
  apiLoginToken,
  createApiClaim,
  createApiFarmerAndVerifyPhone,
  createApiScheme,
  createGeoAndCatalogIds,
  registerInvitedOfficer,
  uploadApiDocument,
  verifyUserViaOfficerApi,
} from './officer-fixtures';
import {
  clearClaimLandDocForTest,
  setFarmerPendingForRejectionTest,
} from './officer-cleanup';

export interface ClaimsVerifFixture {
  emails: string[];
  phones: string[];
  schemeIds: number[];
  bharatpurSchemeId: number;
  ktmClaimFarmerName: string;
  farmer1Email: string;
  farmer1Name: string;
  claim1Id: number;
  claim1Voucher: string;
  farmer2Email: string;
  farmer2Name: string;
  claim2Id: number;
  missingDocClaimId: number;
  oneDocToken: string;
  oneDocFarmerName: string;
  pendingRejectFarmerName: string;
  pendingKtmFarmerName: string;
}

export async function createClaimsVerifFixture(
  request: APIRequestContext,
  runId: string,
): Promise<ClaimsVerifFixture> {
  const emails: string[] = [];
  const phones: string[] = [];
  const schemeIds: number[] = [];

  const officerToken = await apiLoginToken(request, 'officer@agrosadhan.gov.np');
  const adminToken = await apiLoginToken(request, 'admin@agrosadhan.gov.np');
  const geo = await createGeoAndCatalogIds(request);

  const bharatpurSchemeId = await createApiScheme(request, officerToken, {
    title: `Officer Claims Scheme ${runId}`,
    municipalityId: geo.bharatpurId,
    categoryId: geo.categoryId,
    unitId: geo.unitId,
    totalQuota: 20,
  });
  schemeIds.push(bharatpurSchemeId);

  const ktmSchemeId = await createApiScheme(request, adminToken, {
    title: `KTM Scope Scheme ${runId}`,
    municipalityId: geo.kathmanduId,
    categoryId: geo.categoryId,
    unitId: geo.unitId,
    totalQuota: 10,
  });
  schemeIds.push(ktmSchemeId);

  const farmer1Email = `e2e-off-f1-${runId}@example.com`;
  const f1Phone = `9820${runId}`;
  const farmer1Name = 'Gita Adhikari';
  emails.push(farmer1Email);
  phones.push(f1Phone);
  const f1 = await createApiFarmerAndVerifyPhone(request, {
    name: farmer1Name,
    email: farmer1Email,
    phone: f1Phone,
    wardId: geo.bharatpurWard2Id,
    citizenshipNumber: `37-11-${runId}`,
  });
  const f1Cit = await uploadApiDocument(request, f1.token, 'CITIZENSHIP', 'cit1.png');
  const f1Land = await uploadApiDocument(request, f1.token, 'LAND_CERTIFICATE', 'land1.pdf');
  await verifyUserViaOfficerApi(request, officerToken, f1.userId);
  const c1 = await createApiClaim(request, f1.token, {
    schemeId: bharatpurSchemeId,
    requestedUnits: 2,
    citizenshipDocId: f1Cit,
    landCertificateDocId: f1Land,
    landArea: '3 ropani',
  });

  const farmer2Email = `e2e-off-f2-${runId}@example.com`;
  const f2Phone = `9821${runId}`;
  const farmer2Name = 'Bhim Paudel';
  emails.push(farmer2Email);
  phones.push(f2Phone);
  const f2 = await createApiFarmerAndVerifyPhone(request, {
    name: farmer2Name,
    email: farmer2Email,
    phone: f2Phone,
    wardId: geo.bharatpurWard2Id,
    citizenshipNumber: `37-12-${runId}`,
  });
  const f2Cit = await uploadApiDocument(request, f2.token, 'CITIZENSHIP', 'cit2.png');
  const f2Land = await uploadApiDocument(request, f2.token, 'LAND_CERTIFICATE', 'land2.pdf');
  await verifyUserViaOfficerApi(request, officerToken, f2.userId);
  const c2 = await createApiClaim(request, f2.token, {
    schemeId: bharatpurSchemeId,
    requestedUnits: 1,
    citizenshipDocId: f2Cit,
    landCertificateDocId: f2Land,
    landArea: '1 ropani',
  });

  const f3Email = `e2e-off-nodoc-${runId}@example.com`;
  const f3Phone = `9822${runId}`;
  emails.push(f3Email);
  phones.push(f3Phone);
  const f3 = await createApiFarmerAndVerifyPhone(request, {
    name: 'Sita Gurung',
    email: f3Email,
    phone: f3Phone,
    wardId: geo.bharatpurWard2Id,
    citizenshipNumber: `37-02-${runId}`,
  });
  const f3Cit = await uploadApiDocument(request, f3.token, 'CITIZENSHIP', 'cit.pdf');
  const f3Land = await uploadApiDocument(request, f3.token, 'LAND_CERTIFICATE', 'land.pdf');
  await verifyUserViaOfficerApi(request, officerToken, f3.userId);
  const missingDocClaim = await createApiClaim(request, f3.token, {
    schemeId: bharatpurSchemeId,
    requestedUnits: 1,
    citizenshipDocId: f3Cit,
    landCertificateDocId: f3Land,
    landArea: '2 ropani',
  });
  clearClaimLandDocForTest(missingDocClaim.id);

  const oneEmail = `e2e-off-1doc-${runId}@example.com`;
  const onePhone = `9824${runId}`;
  const oneDocFarmerName = 'Nirmala Thapa';
  emails.push(oneEmail);
  phones.push(onePhone);
  const fOne = await createApiFarmerAndVerifyPhone(request, {
    name: oneDocFarmerName,
    email: oneEmail,
    phone: onePhone,
    wardId: geo.bharatpurWard2Id,
    citizenshipNumber: `37-14-${runId}`,
  });
  await uploadApiDocument(request, fOne.token, 'CITIZENSHIP', 'cit-only.pdf');

  const f4Email = `e2e-off-rejacc-${runId}@example.com`;
  const f4Phone = `9823${runId}`;
  const pendingRejectFarmerName = 'Mina Magar';
  emails.push(f4Email);
  phones.push(f4Phone);
  const f4 = await createApiFarmerAndVerifyPhone(request, {
    name: pendingRejectFarmerName,
    email: f4Email,
    phone: f4Phone,
    wardId: geo.bharatpurWard2Id,
    citizenshipNumber: `37-03-${runId}`,
  });
  const f4Cit = await uploadApiDocument(request, f4.token, 'CITIZENSHIP', 'cit4.pdf');
  const f4Land = await uploadApiDocument(request, f4.token, 'LAND_CERTIFICATE', 'land4.pdf');
  await verifyUserViaOfficerApi(request, officerToken, f4.userId);
  await createApiClaim(request, f4.token, {
    schemeId: bharatpurSchemeId,
    requestedUnits: 2,
    citizenshipDocId: f4Cit,
    landCertificateDocId: f4Land,
    landArea: '4 ropani',
  });
  setFarmerPendingForRejectionTest(f4.userId);

  const ktmOfficerEmail = `e2e-ktm-off-${runId}@agrosadhan.gov.np`;
  const ktmOfficerPhone = `9825${runId}`;
  emails.push(ktmOfficerEmail);
  phones.push(ktmOfficerPhone);
  const ktmOff = await registerInvitedOfficer(request, {
    name: 'Kathmandu Adhikari',
    email: ktmOfficerEmail,
    phone: ktmOfficerPhone,
    municipalityId: geo.kathmanduId,
    wardId: geo.kathmanduWard1Id,
    verifyPhone: true,
  });

  const ktmFarmerEmail = `e2e-ktm-farm-${runId}@example.com`;
  const ktmFarmerPhone = `9826${runId}`;
  const ktmClaimFarmerName = 'Suman Khadka';
  emails.push(ktmFarmerEmail);
  phones.push(ktmFarmerPhone);
  const kf = await createApiFarmerAndVerifyPhone(request, {
    name: ktmClaimFarmerName,
    email: ktmFarmerEmail,
    phone: ktmFarmerPhone,
    wardId: geo.kathmanduWard1Id,
    citizenshipNumber: `27-01-${runId}`,
  });
  const kCit = await uploadApiDocument(request, kf.token, 'CITIZENSHIP', 'kcit.pdf');
  const kLand = await uploadApiDocument(request, kf.token, 'LAND_CERTIFICATE', 'kland.pdf');
  await verifyUserViaOfficerApi(request, ktmOff.token, kf.userId);
  await createApiClaim(request, kf.token, {
    schemeId: ktmSchemeId,
    requestedUnits: 1,
    citizenshipDocId: kCit,
    landCertificateDocId: kLand,
    landArea: '1 ropani',
  });

  const pendingKtmEmail = `e2e-ktm-pend-${runId}@example.com`;
  const pendingKtmPhone = `9835${runId}`;
  const pendingKtmFarmerName = 'Bikash Tamang';
  emails.push(pendingKtmEmail);
  phones.push(pendingKtmPhone);
  const kPend = await createApiFarmerAndVerifyPhone(request, {
    name: pendingKtmFarmerName,
    email: pendingKtmEmail,
    phone: pendingKtmPhone,
    wardId: geo.kathmanduWard1Id,
    citizenshipNumber: `27-02-${runId}`,
  });
  await uploadApiDocument(request, kPend.token, 'CITIZENSHIP', 'kp-cit.pdf');

  expect(claim1IdOrZero(c1.id)).toBeGreaterThan(0);

  return {
    emails,
    phones,
    schemeIds,
    bharatpurSchemeId,
    ktmClaimFarmerName,
    farmer1Email,
    farmer1Name,
    claim1Id: c1.id,
    claim1Voucher: buildVoucherCode(c1.id, c1.appliedDate),
    farmer2Email,
    farmer2Name,
    claim2Id: c2.id,
    missingDocClaimId: missingDocClaim.id,
    oneDocToken: fOne.token,
    oneDocFarmerName,
    pendingRejectFarmerName,
    pendingKtmFarmerName,
  };
}

function claim1IdOrZero(id: number): number {
  return id;
}
