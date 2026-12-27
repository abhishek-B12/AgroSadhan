import { expect, test } from '@playwright/test';
import { extractOtpCode, waitForOutboxEntry } from './auth-helpers';
import { loginInBrowser } from './farmer-portal-helpers';
import {
  clearRateLimits,
  getSixTableCounts,
  type SixTableCounts,
} from './officer-cleanup';
import {
  apiLoginToken,
  createGeoAndCatalogIds,
  uploadApiDocument,
  verifyUserViaOfficerApi,
} from './officer-fixtures';
import { execFileSync } from 'node:child_process';
import { getTestDatabaseUrl } from './test-db-url';

const API_URL = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
const RUN_ID = `${Date.now()}`.slice(-6);

function runSql(sql: string): string {
  const parsed = new URL(getTestDatabaseUrl());
  const args = [
    '-h',
    parsed.hostname,
    '-P',
    parsed.port || '3306',
    '-u',
    decodeURIComponent(parsed.username),
  ];
  if (parsed.password) args.push(`-p${decodeURIComponent(parsed.password)}`);
  args.push(parsed.pathname.replace(/^\/+/, ''));
  return execFileSync('mysql', [...args, '-N', '-B', '-e', sql], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

test.describe('API-5c vendor re-review hides and restores listings', () => {
  let beforeCounts: SixTableCounts;
  const email = `api5c-vendor-${RUN_ID}@example.com`;
  const phone = `9874${RUN_ID}`.slice(0, 10);
  const productTitle = `API5c Tomato ${RUN_ID}`;
  let createdProductId = 0;

  test.beforeAll(() => {
    clearRateLimits();
    beforeCounts = getSixTableCounts();
  });

  test.afterAll(() => {
    const safeEmail = email.replaceAll("'", "''");
    if (createdProductId) {
      runSql(`DELETE FROM products WHERE id = ${createdProductId};`);
    }
    runSql(`
      DELETE n FROM notifications n
      JOIN users u ON u.id = n.userId
      WHERE u.email = '${safeEmail}';
      DELETE d FROM user_documents d
      JOIN users u ON u.id = d.userId
      WHERE u.email = '${safeEmail}';
      DELETE p FROM products p
      JOIN vendor_profiles vp ON vp.id = p.vendorProfileId
      JOIN users u ON u.id = vp.userId
      WHERE u.email = '${safeEmail}';
      DELETE vt FROM verification_tokens vt
      JOIN users u ON u.id = vt.userId
      WHERE u.email = '${safeEmail}';
      DELETE vp FROM vendor_profiles vp
      JOIN users u ON u.id = vp.userId
      WHERE u.email = '${safeEmail}';
      DELETE FROM users WHERE email = '${safeEmail}';
    `);
    clearRateLimits();
    const afterCounts = getSixTableCounts();
    expect(afterCounts, 'api5c-rereview.spec.ts DB cleanup').toEqual(
      beforeCounts,
    );
  });

  test('confirm modal appears, product leaves marketplace, returns after officer approves', async ({
    page,
    request,
  }) => {
    const geo = await createGeoAndCatalogIds(request);
    const officerToken = await apiLoginToken(
      request,
      'officer@agrosadhan.gov.np',
    );

    const regRes = await request.post(`${API_URL}/auth/register`, {
      data: {
        name: 'API FiveC Vendor',
        email,
        phone,
        password: 'VendorPassword1',
        role: 'VENDOR',
        wardId: geo.bharatpurWard2Id,
        businessName: `FiveC Agro ${RUN_ID}`,
        panNumber: `6${RUN_ID}`.padEnd(9, '1').slice(0, 9),
        shopAddress: 'Narayangarh Main Road',
      },
    });
    expect(regRes.ok(), await regRes.text()).toBeTruthy();
    const otpMsg = await waitForOutboxEntry(
      request,
      phone,
      'otp_phone_verification',
    );
    const vRes = await request.post(`${API_URL}/auth/verify-otp`, {
      data: { phone, token: extractOtpCode(otpMsg) },
    });
    expect(vRes.ok(), await vRes.text()).toBeTruthy();

    const vendorToken = await apiLoginToken(request, email, 'VendorPassword1');
    const meRes = await request.get(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${vendorToken}` },
    });
    const vendorId = ((await meRes.json()) as { data: { id: number } }).data.id;
    await uploadApiDocument(
      request,
      vendorToken,
      'BUSINESS_REGISTRATION',
      'biz.pdf',
    );
    await verifyUserViaOfficerApi(request, officerToken, vendorId);

    const prodRes = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${vendorToken}` },
      data: {
        title: productTitle,
        description: 'Organic tomato seeds for testing re-review visibility',
        categoryId: geo.categoryId,
        unitId: geo.unitId,
        price: 240,
        discountPercent: 0,
        stockQuantity: 15,
      },
    });
    expect(prodRes.ok(), await prodRes.text()).toBeTruthy();
    const prodJson = (await prodRes.json()) as { data?: { id?: number }; id?: number };
    createdProductId = prodJson.data?.id ?? prodJson.id ?? 0;

    // 1. Visible publicly before re-review
    await page.goto(
      `/en/marketplace?search=${encodeURIComponent(productTitle)}`,
    );
    await expect(page.getByText(productTitle).first()).toBeVisible();

    // 2. Vendor changes business name -> confirm modal appears
    await loginInBrowser(page, email, 'VendorPassword1');
    await page.goto('/en/vendor/profile');
    await page.locator('#vendor-business-name').fill(`FiveC Agro Renamed ${RUN_ID}`);
    await page.getByRole('button', { name: 'Save' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/hidden from buyers/i);
    await dialog.getByRole('button', { name: 'Save and send to review' }).click();

    await expect(page.locator('#main-content').getByRole('status')).toContainText(/hidden from buyers/i);

    // 3. Vendor dashboard and product row show "Hidden from buyers"
    await page.goto('/en/vendor');
    await expect(page.getByText(/hidden from buyers/i).first()).toBeVisible();
    await page.goto('/en/vendor/products');
    await expect(
      page.locator('table').getByText('Hidden from buyers').first(),
    ).toBeVisible();

    // 4. Product leaves public marketplace
    await page.goto(
      `/en/marketplace?search=${encodeURIComponent(productTitle)}`,
    );
    await expect(page.getByText(productTitle)).toHaveCount(0);

    // 5. Officer approves vendor via UI (proxy revalidates marketplace) -> product returns
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    await page.goto('/en/officer/verifications');
    const vendorRow = page.locator(`tr[data-verification-id="${vendorId}"]`);
    await expect(vendorRow).toBeVisible();
    await expect(vendorRow).toContainText(/Re-review/i);
    await vendorRow.getByRole('button', { name: 'Approve' }).click();
    const reviewModal = page.getByRole('dialog');
    await expect(reviewModal).toBeVisible();
    await reviewModal.getByRole('button', { name: /Confirm/i }).click();
    await expect(vendorRow).toHaveCount(0);

    await page.goto(
      `/en/marketplace?search=${encodeURIComponent(productTitle)}`,
    );
    await expect(page.getByText(productTitle).first()).toBeVisible();
  });
});
