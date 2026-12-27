import { expect, test } from '@playwright/test';
import { holdConfirmButton } from './hold-helpers';
import {
  cleanupAdminArtifactsAndAssert,
  createVerifiedApiVendor,
  getAdminBaselineCounts,
  getMaxNotificationId,
  getSchemeRemainingQuota,
} from './admin-fixtures';
import type { FullSuiteCounts } from './db-cleanup-helpers';
import { loginInBrowser } from './farmer-portal-helpers';
import { clearRateLimits } from './officer-cleanup';
import {
  apiLoginToken,
  createApiClaim,
  createApiFarmerAndVerifyPhone,
  createApiScheme,
  createGeoAndCatalogIds,
  uploadApiDocument,
  verifyUserViaOfficerApi,
} from './officer-fixtures';

const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('AgroSadhan Admin Users Ward Correction & Revoke', () => {
  let beforeCounts: FullSuiteCounts;
  let maxNotifIdBefore = 0;
  const emails: string[] = [];
  const phones: string[] = [];
  const schemeIds: number[] = [];

  test.beforeAll(() => {
    clearRateLimits();
    beforeCounts = getAdminBaselineCounts();
    maxNotifIdBefore = getMaxNotificationId();
  });

  test.afterAll(() => {
    cleanupAdminArtifactsAndAssert({
      label: 'admin-users.spec.ts',
      beforeCounts,
      emails,
      phones,
      schemeIds,
      maxNotifIdBefore,
    });
  });

  test('users page protects admin, ward move cancels claim and restores quota, and vendor revoke blocks writes', async ({
    page,
    browser,
  }) => {
    const officerToken = await apiLoginToken(
      page.request,
      'officer@agrosadhan.gov.np',
    );
    const geo = await createGeoAndCatalogIds(page.request);

    const schemeId = await createApiScheme(page.request, officerToken, {
      title: `Admin Ward Move Scheme ${RUN_ID}`,
      municipalityId: geo.bharatpurId,
      categoryId: geo.categoryId,
      unitId: geo.unitId,
      totalQuota: 10,
    });
    schemeIds.push(schemeId);

    const farmerEmail = `e2e-adm-farm-${RUN_ID}@example.com`;
    const farmerPhone = `9832${RUN_ID}`;
    const vendorEmail = `e2e-adm-vend-${RUN_ID}@example.com`;
    const vendorPhone = `9833${RUN_ID}`;
    emails.push(farmerEmail, vendorEmail);
    phones.push(farmerPhone, vendorPhone);

    const farmer = await createApiFarmerAndVerifyPhone(page.request, {
      name: 'Dipendra Basnet',
      email: farmerEmail,
      phone: farmerPhone,
      wardId: geo.bharatpurWard2Id,
      citizenshipNumber: `38-11-${RUN_ID}`,
    });
    const citId = await uploadApiDocument(
      page.request,
      farmer.token,
      'CITIZENSHIP',
      'c.png',
    );
    const landId = await uploadApiDocument(
      page.request,
      farmer.token,
      'LAND_CERTIFICATE',
      'l.pdf',
    );
    await verifyUserViaOfficerApi(page.request, officerToken, farmer.userId);
    await createApiClaim(page.request, farmer.token, {
      schemeId,
      requestedUnits: 2,
      citizenshipDocId: citId,
      landCertificateDocId: landId,
      landArea: '4 kattha',
    });
    expect(getSchemeRemainingQuota(schemeId)).toBe(8);

    const vendor = await createVerifiedApiVendor(page.request, {
      name: 'Harihar Traders Owner',
      email: vendorEmail,
      phone: vendorPhone,
      wardId: geo.bharatpurWard2Id,
      citizenshipNumber: `39-11-${RUN_ID}`,
      businessName: `Harihar Agro ${RUN_ID}`,
      panNumber: `601${RUN_ID}`,
      officerToken,
    });

    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    await page.goto('/en/admin/users');

    const adminCard = page.locator('tbody tr[data-user-id]', {
      hasText: 'Central Administrator',
    });
    await expect(
      adminCard.getByRole('button', { name: 'Protected Role' }),
    ).toBeDisabled();

    await page.getByLabel('Search accounts').fill('Dipendra Basnet');
    const farmerCard = page.locator(`[data-user-id="${farmer.userId}"]`);
    await farmerCard.getByRole('button', { name: 'Correct Ward' }).click();
    const wardDialog = page.getByRole('dialog');
    await wardDialog
      .getByLabel('Municipality')
      .selectOption(String(geo.kathmanduId));
    const modalWardSelect = wardDialog.getByLabel('Ward');
    await expect(
      modalWardSelect.locator(`option[value="${geo.kathmanduWard1Id}"]`),
    ).toBeAttached();
    await modalWardSelect.selectOption(String(geo.kathmanduWard1Id));
    await wardDialog.getByRole('button', { name: 'Save Ward Change' }).click();
    await expect(page.getByText(/Cancelled pending claims: 1/i)).toBeVisible();
    expect(getSchemeRemainingQuota(schemeId)).toBe(10);

    await page.getByLabel('Search accounts').fill(String(vendor.userId));
    await page.getByLabel('User ID').fill(String(vendor.userId));
    await page
      .getByTestId('direct-user-action-card')
      .getByRole('button', { name: 'Revoke Verification' })
      .click();
    const revokeDialog = page.getByRole('dialog');
    await revokeDialog
      .getByLabel('Revocation Reason')
      .fill('Expired registration document submitted');
    await holdConfirmButton(
      page,
      revokeDialog.getByRole('button', { name: 'Confirm Revoke' }),
    );
    await expect(page.getByText(/Verification Revoked/i)).toBeVisible();

    const vCtx = await browser.newContext();
    const vPage = await vCtx.newPage();
    await loginInBrowser(vPage, vendorEmail, 'VendorPass123');
    await vPage.goto('/en/vendor');
    await expect(vPage.getByText('Rejected').first()).toBeVisible();
    await expect(
      vPage.getByText('Expired registration document submitted'),
    ).toBeVisible();

    const writeRes = await vPage.request.post('/api/proxy/products', {
      headers: { Origin: 'http://localhost:3001' },
      data: {
        title: 'Blocked Vendor Listing',
        description: 'Should be rejected after admin revocation.',
        categoryId: geo.categoryId,
        unitId: geo.unitId,
        price: 500,
        discountPercent: 0,
        stockQuantity: 1,
      },
    });
    expect(writeRes.status()).toBe(403);
    const writeJson = (await writeRes.json()) as { message?: string };
    expect(writeJson.message).toBe(
      'Vendor account awaits municipal document verification',
    );
    await vCtx.close();
  });
});
