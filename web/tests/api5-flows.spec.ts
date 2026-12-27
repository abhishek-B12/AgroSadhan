import { expect, test } from '@playwright/test';
import { loginInBrowser } from './farmer-portal-helpers';
import { holdConfirmButton } from './hold-helpers';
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
  uploadApiDocument,
  verifyUserViaOfficerApi,
} from './officer-fixtures';

const API_URL = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('API-5 Web Flows (Security, Verifications Rejected Tab, Scheme Edit, Voucher Collect)', () => {
  let beforeCounts: SixTableCounts;
  let maxIdsBefore: { maxNotifId: number; maxSchemeId: number };
  const emails: string[] = [];
  const phones: string[] = [];
  const schemeIds: number[] = [];

  test.beforeAll(() => {
    clearRateLimits();
    beforeCounts = getSixTableCounts();
    maxIdsBefore = getMaxIdsSnapshot();
  });

  test.afterAll(() => {
    cleanupOfficerArtifactsAndAssert({
      label: 'api5-flows.spec.ts',
      beforeCounts,
      emails,
      phones,
      schemeIds,
      maxNotifIdBefore: maxIdsBefore.maxNotifId,
      maxSchemeIdBefore: maxIdsBefore.maxSchemeId,
    });
    clearRateLimits();
  });

  test('account security: change password replaces session cookie and delete modal holds to confirm', async ({
    page,
    request,
  }) => {
    const geo = await createGeoAndCatalogIds(request);
    const email = `api5-sec-${RUN_ID}@example.com`;
    const phone = `9876${RUN_ID}`.slice(0, 10);
    emails.push(email);
    phones.push(phone);

    await createApiFarmerAndVerifyPhone(request, {
      name: 'Bikram Sec User',
      email,
      phone,
      wardId: geo.bharatpurWard2Id,
      citizenshipNumber: `38-99-${RUN_ID}`,
      password: 'OldPassword1',
    });

    await loginInBrowser(page, email, 'OldPassword1');
    await page.goto('/en/account');
    await page.locator('#sec-current-password').fill('WrongPassword9');
    await page.locator('#sec-new-password').fill('NewPassword2');
    await page.getByRole('button', { name: 'Change Password' }).click();
    await expect(page.getByText('Invalid credentials provided.')).toBeVisible();

    await page.locator('#sec-current-password').fill('OldPassword1');
    await page.locator('#sec-new-password').fill('NewPassword2');
    await page.getByRole('button', { name: 'Change Password' }).click();
    await expect(page.getByText(/Password changed/i)).toBeVisible();

    await page.reload();
    await expect(page.locator('#main-content').getByText('Bikram Sec User')).toBeVisible();

    await page.getByRole('button', { name: 'Delete Account' }).click();
    const modal = page.getByRole('dialog');
    await modal.locator('#delete-account-password').fill('NewPassword2');
    await holdConfirmButton(page, modal.getByRole('button', { name: 'Hold to Delete' }));
    await expect(page).toHaveURL(/\/en\/login/);
  });

  test('scheme edit locks fields after application and voucher collect shows Collected stamp', async ({
    page,
    request,
  }) => {
    const geo = await createGeoAndCatalogIds(request);
    const officerToken = await apiLoginToken(request, 'officer@agrosadhan.gov.np');
    const schemeId = await createApiScheme(request, officerToken, {
      title: `API5 Web Scheme ${RUN_ID}`,
      municipalityId: geo.bharatpurId,
      categoryId: geo.categoryId,
      unitId: geo.unitId,
      subsidyPercentage: 25,
      totalQuota: 10,
      perFarmerLimit: 2,
    });
    schemeIds.push(schemeId);

    const farmerEmail = `api5-wf-${RUN_ID}@example.com`;
    const farmerPhone = `9875${RUN_ID}`.slice(0, 10);
    emails.push(farmerEmail);
    phones.push(farmerPhone);
    const farmer = await createApiFarmerAndVerifyPhone(request, {
      name: 'Sita Web Farmer',
      email: farmerEmail,
      phone: farmerPhone,
      wardId: geo.bharatpurWard2Id,
      citizenshipNumber: `38-88-${RUN_ID}`,
    });
    const citId = await uploadApiDocument(request, farmer.token, 'CITIZENSHIP', 'c.pdf');
    const landId = await uploadApiDocument(request, farmer.token, 'LAND_CERTIFICATE', 'l.pdf');
    await verifyUserViaOfficerApi(request, officerToken, farmer.userId);
    const claimCreated = await createApiClaim(request, farmer.token, {
      schemeId,
      requestedUnits: 2,
      citizenshipDocId: citId,
      landCertificateDocId: landId,
      landArea: '1 ropani',
    });
    const appId = typeof claimCreated === 'number' ? claimCreated : claimCreated.id;

    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    await page.goto(`/en/officer/schemes/${schemeId}/edit`);
    await expect(page.locator('#edit-rate')).toBeDisabled();
    await page.locator('#edit-quota').fill('12');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page).toHaveURL(/\/en\/officer\/schemes$/);

    const reviewRes = await request.patch(`${API_URL}/subsidies/applications/${appId}/review`, {
      headers: { Authorization: `Bearer ${officerToken}` },
      data: { status: 'APPROVED' },
    });
    expect(reviewRes.ok()).toBeTruthy();

    const year = new Date().getFullYear();
    const voucherCode = `AG-SUB-${year}-${String(appId).padStart(5, '0')}`;
    await page.goto(`/en/officer/vouchers?code=${voucherCode}`);
    await holdConfirmButton(page, page.getByRole('button', { name: 'Mark as Collected' }));
    await expect(page.getByText('Collected').first()).toBeVisible();

    await page.goto('/en/officer/verifications');
    await expect(page.getByRole('tab', { name: /Pending/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Rejected/i })).toBeVisible();
  });
});
