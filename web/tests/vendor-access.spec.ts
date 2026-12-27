import { expect, test } from '@playwright/test';
import { extractOtpCode, waitForOutboxEntry } from './auth-helpers';
import { getDbBaselineSnapshot, loadFixtureJson } from './farmer-portal-helpers';
import {
  cleanupVendorTestArtifacts,
  loginUiSession,
  VALID_PDF,
} from './vendor-portal-helpers';

const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('AgroSadhan Pending Vendor Access & Mobile Checks', () => {
  let maxNotifIdBefore = 0;
  let fixture: Awaited<ReturnType<typeof loadFixtureJson>>;
  const tempEmails: string[] = [];
  const tempPhones: string[] = [];

  test.beforeAll(async () => {
    maxNotifIdBefore = getDbBaselineSnapshot().maxNotifId;
    fixture = await loadFixtureJson();
  });

  test.afterAll(() => {
    cleanupVendorTestArtifacts({
      createdProductIds: [],
      tempEmails,
      tempPhones,
      maxNotifIdBefore,
    });
  });

  test('pending vendor sees blocked writes, gets API 403, manages documents, checks role isolation and 375px layout', async ({
    browser,
    request,
  }) => {
    const phone = `9833${RUN_ID}`;
    const email = `e2e-vendor-${RUN_ID}@example.com`;
    tempEmails.push(email);
    tempPhones.push(phone);

    const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
    const regRes = await request.post(`${apiUrl}/auth/register`, {
      data: {
        name: 'Hari Maya Magar',
        email,
        phone,
        password: 'VendorPass123',
        role: 'VENDOR',
        wardId: fixture.bharatpurWard2Id,
        businessName: `Magar Agri Inputs ${RUN_ID}`,
        panNumber: `70${RUN_ID}1`.slice(0, 9),
        shopAddress: 'Bharatpur-2, Chitwan',
      },
    });
    expect(regRes.status()).toBe(201);

    const otpMsg = await waitForOutboxEntry(
      request,
      phone,
      'otp_phone_verification',
    );
    const verifyRes = await request.post(`${apiUrl}/auth/verify-otp`, {
      data: { phone, token: extractOtpCode(otpMsg) },
    });
    expect(verifyRes.status()).toBe(200);

    const directLogin = await request.post(`${apiUrl}/auth/login`, {
      data: { identifier: email, password: 'VendorPass123' },
    });
    const pendingToken = (
      (await directLogin.json()) as { data?: { accessToken?: string } }
    ).data?.accessToken;
    expect(pendingToken).toBeTruthy();

    const blockedPost = await request.post(`${apiUrl}/products`, {
      headers: { Authorization: `Bearer ${pendingToken}` },
      data: {
        title: 'Blocked Probe Item',
        description: 'Unverified vendor should receive 403 forbidden.',
        categoryId: 1,
        unitId: 1,
        price: 500,
        discountPercent: 0,
        stockQuantity: 5,
      },
    });
    expect(blockedPost.status()).toBe(403);

    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await loginUiSession(page, email, 'VendorPass123');

    await page.goto('/en/vendor');
    await expect(page.getByText('Pending Review')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Add Product' }),
    ).toBeDisabled();

    await page.goto('/en/vendor/products');
    await expect(
      page.getByText(/awaits municipal verification/i),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Add Product' }),
    ).toBeDisabled();

    await page.goto('/en/vendor/documents');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'business-reg.pdf',
      mimeType: 'application/pdf',
      buffer: VALID_PDF,
    });
    await page.getByRole('button', { name: 'Upload Document' }).click();
    await expect(page.getByText('business-reg.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).first().click();
    await page.getByRole('button', { name: 'Confirm Delete' }).click();
    await expect(page.getByText('business-reg.pdf')).toHaveCount(0);

    // Vendor visiting /en/farmer lands on /en/forbidden
    await page.goto('/en/farmer');
    await expect(page).toHaveURL(/\/en\/forbidden$/);

    // 375px horizontal overflow check across vendor routes in en & ne
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileUrls = [
      '/en/vendor',
      '/ne/vendor',
      '/en/vendor/products',
      '/ne/vendor/products',
      '/en/vendor/products/new',
      '/ne/vendor/products/new',
      '/en/vendor/documents',
      '/ne/vendor/documents',
      '/en/vendor/profile',
      '/ne/vendor/profile',
    ];
    for (const url of mobileUrls) {
      await page.goto(url);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, url).toBeLessThanOrEqual(0);
    }
    await ctx.close();

    // Farmer visiting /en/vendor lands on /en/forbidden
    const farmerCtx = await browser.newContext();
    const farmerPage = await farmerCtx.newPage();
    await loginUiSession(farmerPage, 'farmer@agrosadhan.com');
    await farmerPage.goto('/en/vendor');
    await expect(farmerPage).toHaveURL(/\/en\/forbidden$/);
    await farmerCtx.close();
  });
});
