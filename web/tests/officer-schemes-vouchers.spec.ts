import { expect, test } from '@playwright/test';
import { buildVoucherCode } from '../src/lib/officer-normalizers';
import { getTomorrowDateInputMin } from '../src/lib/validation/officer';
import {
  cleanupOfficerArtifactsAndAssert,
  clearRateLimits,
  getMaxIdsSnapshot,
  getSixTableCounts,
  type SixTableCounts,
} from './officer-cleanup';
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
import { loginInBrowser } from './farmer-portal-helpers';

const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('AgroSadhan Officer Schemes & Vouchers UI', () => {
  let beforeCounts: SixTableCounts;
  let maxIdsBefore: { maxNotifId: number; maxSchemeId: number };
  const emails: string[] = [];
  const phones: string[] = [];
  const schemeIds: number[] = [];

  let approvedVoucherCode = '';
  let pendingVoucherCode = '';
  let ktmVoucherCode = '';

  test.beforeAll(async ({ request }) => {
    clearRateLimits();
    beforeCounts = getSixTableCounts();
    maxIdsBefore = getMaxIdsSnapshot();

    const officerToken = await apiLoginToken(request, 'officer@agrosadhan.gov.np');
    const adminToken = await apiLoginToken(request, 'admin@agrosadhan.gov.np');
    const geo = await createGeoAndCatalogIds(request);

    const bharatpurSchemeId = await createApiScheme(request, officerToken, {
      title: `Voucher Base Scheme ${RUN_ID}`,
      municipalityId: geo.bharatpurId,
      categoryId: geo.categoryId,
      unitId: geo.unitId,
      totalQuota: 15,
    });
    schemeIds.push(bharatpurSchemeId);

    const ktmSchemeId = await createApiScheme(request, adminToken, {
      title: `Kathmandu Voucher Seeds ${RUN_ID}`,
      municipalityId: geo.kathmanduId,
      categoryId: geo.categoryId,
      unitId: geo.unitId,
      totalQuota: 10,
    });
    schemeIds.push(ktmSchemeId);

    const bfEmail = `e2e-off-vouch-${RUN_ID}@example.com`;
    const bfPhone = `9827${RUN_ID}`;
    emails.push(bfEmail);
    phones.push(bfPhone);
    const bf = await createApiFarmerAndVerifyPhone(request, {
      name: 'Kamal Poudel',
      email: bfEmail,
      phone: bfPhone,
      wardId: geo.bharatpurWard2Id,
      citizenshipNumber: `37-20-${RUN_ID}`,
    });
    const bCit = await uploadApiDocument(request, bf.token, 'CITIZENSHIP', 'bcit.pdf');
    const bLand = await uploadApiDocument(request, bf.token, 'LAND_CERTIFICATE', 'bland.pdf');
    await verifyUserViaOfficerApi(request, officerToken, bf.userId);

    const cApproved = await createApiClaim(request, bf.token, {
      schemeId: bharatpurSchemeId,
      requestedUnits: 1,
      citizenshipDocId: bCit,
      landCertificateDocId: bLand,
      landArea: '2 ropani',
    });
    const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
    const revRes = await request.patch(
      `${apiUrl}/subsidies/applications/${cApproved.id}/review`,
      {
        headers: { Authorization: `Bearer ${officerToken}` },
        data: { status: 'APPROVED', remarks: 'Approved for lookup test' },
      },
    );
    expect(revRes.status()).toBe(200);
    approvedVoucherCode = buildVoucherCode(cApproved.id, cApproved.appliedDate);

    const cPending = await createApiClaim(request, bf.token, {
      schemeId: bharatpurSchemeId,
      requestedUnits: 1,
      citizenshipDocId: bCit,
      landCertificateDocId: bLand,
      landArea: '1 ropani',
    });
    pendingVoucherCode = buildVoucherCode(cPending.id, cPending.appliedDate);

    const ktmOffEmail = `e2e-ktm-voff-${RUN_ID}@agrosadhan.gov.np`;
    const ktmOffPhone = `9828${RUN_ID}`;
    emails.push(ktmOffEmail);
    phones.push(ktmOffPhone);
    const ktmOff = await registerInvitedOfficer(request, {
      name: 'Binod Shrestha',
      email: ktmOffEmail,
      phone: ktmOffPhone,
      municipalityId: geo.kathmanduId,
      wardId: geo.kathmanduWard1Id,
      verifyPhone: true,
    });

    const kfEmail = `e2e-ktm-vf-${RUN_ID}@example.com`;
    const kfPhone = `9829${RUN_ID}`;
    emails.push(kfEmail);
    phones.push(kfPhone);
    const kf = await createApiFarmerAndVerifyPhone(request, {
      name: 'Ramesh Karki',
      email: kfEmail,
      phone: kfPhone,
      wardId: geo.kathmanduWard1Id,
      citizenshipNumber: `27-21-${RUN_ID}`,
    });
    const kCit = await uploadApiDocument(request, kf.token, 'CITIZENSHIP', 'kcit.pdf');
    const kLand = await uploadApiDocument(request, kf.token, 'LAND_CERTIFICATE', 'kland.pdf');
    await verifyUserViaOfficerApi(request, ktmOff.token, kf.userId);
    const cKtm = await createApiClaim(request, kf.token, {
      schemeId: ktmSchemeId,
      requestedUnits: 1,
      citizenshipDocId: kCit,
      landCertificateDocId: kLand,
      landArea: '1 ropani',
    });
    const revKtm = await request.patch(
      `${apiUrl}/subsidies/applications/${cKtm.id}/review`,
      {
        headers: { Authorization: `Bearer ${ktmOff.token}` },
        data: { status: 'APPROVED' },
      },
    );
    expect(revKtm.status()).toBe(200);
    ktmVoucherCode = buildVoucherCode(cKtm.id, cKtm.appliedDate);
  });

  test.afterAll(() => {
    cleanupOfficerArtifactsAndAssert({
      label: 'officer-schemes-vouchers.spec.ts',
      beforeCounts,
      emails,
      phones,
      schemeIds,
      maxNotifIdBefore: maxIdsBefore.maxNotifId,
      maxSchemeIdBefore: maxIdsBefore.maxSchemeId,
    });
  });

  test('create scheme validates deadline & preview, publishes to public list, and closes out', async ({
    page,
  }) => {
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    await page.goto('/en/officer/schemes/new');

    await expect(page.locator('#scheme-percentage')).toHaveValue('');
    await expect(page.getByText('Amount depends on the municipality')).toBeVisible();

    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const tomorrowStr = getTomorrowDateInputMin();
    const newTitle = `Sprayer Grant E2E ${RUN_ID}`;

    await page.locator('#scheme-title').fill(newTitle);
    await page.locator('#scheme-description').fill('Sprayer municipal program.');
    await page.locator('#scheme-percentage').fill('40');
    await page.locator('#scheme-max-amount').fill('2500');
    await page.locator('#scheme-standard-price').fill('5000');
    await expect(page.getByText('Estimate', { exact: true })).toBeVisible();
    await expect(page.getByText('Rs. 2,000.00')).toBeVisible();

    await page.locator('#scheme-total-quota').fill('15');
    await page.locator('#scheme-fiscal-year').fill('2082/83');
    await page.locator('#scheme-deadline').fill(todayStr);
    await page.getByRole('button', { name: 'Review & Create Scheme' }).click();
    await expect(
      page.getByText('Deadline must be tomorrow or a future date.'),
    ).toBeVisible();

    await page.locator('#scheme-deadline').fill(tomorrowStr);
    await page.getByRole('button', { name: 'Review & Create Scheme' }).click();
    await page.getByRole('button', { name: 'Create Scheme', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/officer\/schemes$/);
    await expect(page.locator('tbody tr', { hasText: newTitle })).toBeVisible();

    await page.goto('/en/subsidies');
    await expect(page.getByText(newTitle)).toBeVisible();

    await page.goto('/en/officer/schemes');
    const schemeCard = page.locator('tbody tr', { hasText: newTitle });
    await schemeCard.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm Close' }).click();
    await expect(page.getByText(/has been closed/i)).toBeVisible();

    await page.goto('/en/subsidies');
    await expect(page.getByText(newTitle)).toHaveCount(0);
  });

  test('voucher lookup handles valid, pending, bad format, and cross-municipality codes', async ({
    page,
  }) => {
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    await page.goto('/en/officer/vouchers');

    await page.locator('#officer-voucher-code').fill('BAD-123');
    await page.getByRole('button', { name: 'Check voucher' }).click();
    await expect(
      page.getByText('Enter a valid voucher code in AG-SUB-YYYY-NNNNN format.'),
    ).toBeVisible();

    await page.locator('#officer-voucher-code').fill(pendingVoucherCode);
    await page.getByRole('button', { name: 'Check voucher' }).click();
    await expect(
      page.getByText('This claim has not been approved yet, so no voucher is valid.'),
    ).toBeVisible();

    await page.locator('#officer-voucher-code').fill(ktmVoucherCode);
    await page.getByRole('button', { name: 'Check voucher' }).click();
    await expect(
      page.getByText(
        'This voucher belongs to another municipality and cannot be inspected by your office.',
      ),
    ).toBeVisible();

    await page.locator('#officer-voucher-code').fill(approvedVoucherCode);
    await page.getByRole('button', { name: 'Check voucher' }).click();
    await expect(page.getByText(approvedVoucherCode).first()).toBeVisible();
    await expect(page.getByText('Kamal Poudel').first()).toBeVisible();
  });
});
