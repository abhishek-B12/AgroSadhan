import { expect, test } from '@playwright/test';
import { extractOtpCode, waitForOutboxEntry } from './auth-helpers';
import { clearRateLimits } from './officer-cleanup';
import {
  cleanupFarmerArtifacts,
  getDbBaselineSnapshot,
  loadFixtureJson,
  loginInBrowser,
  TINY_PDF,
  TINY_PNG,
} from './farmer-portal-helpers';

test.describe('Farmer Overview, Documents, Profile, and Proxy Security', () => {
  let maxNotifIdBefore = 0;
  let fixture: Awaited<ReturnType<typeof loadFixtureJson>>;
  const createdEmails: string[] = [];

  test.beforeAll(async () => {
    clearRateLimits();
    maxNotifIdBefore = getDbBaselineSnapshot().maxNotifId;
    fixture = await loadFixtureJson();
  });

  test.beforeEach(() => {
    clearRateLimits();
  });

  test.afterAll(() => {
    cleanupFarmerArtifacts({
      tempEmails: createdEmails,
      schemeIds: [fixture.wardSchemeId, fixture.liveSchemeId],
      maxNotifIdBefore,
      resetSeedFarmer: true,
    });
  });

  test('verified farmer overview, profile update, document uploads, proxy headers, and 403 cross-farmer access', async ({
    page,
    browser,
  }) => {
    await loginInBrowser(page, 'farmer@agrosadhan.com');

    // 1. Overview & subnav active link
    await page.goto('/en/farmer');
    await expect(
      page.getByRole('heading', { level: 1, name: /verified/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByText(/Bharatpur Metropolitan City/),
    ).toBeVisible();
    await expect(page.getByRole('main').getByText(/Ward 2/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // 2. Profile page edits & security link (no delete-account screen)
    await page.goto('/en/account');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Account Workspace' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Change Password' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Delete Account' }),
    ).toBeVisible();

    await page.locator('#profile-name').fill('Ram Bahadur Thapa Updated');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Profile updated successfully.')).toBeVisible();
    await page.reload();
    await expect(
      page.getByText('Ram Bahadur Thapa Updated').first(),
    ).toBeVisible();
    await page.locator('#profile-name').fill('Ram Bahadur Thapa');
    await page.getByRole('button', { name: 'Save' }).click();

    // 3. Documents page: no vendor option, client 6MB check, server text-as-pdf check, valid PDF & PNG, verified delete refused
    await page.goto('/en/farmer/documents');
    const typeSelect = page.getByLabel(/Document Type/);
    await expect(typeSelect.locator('option')).toHaveCount(2);
    await expect(
      typeSelect.locator('option[value="BUSINESS_REGISTRATION"]'),
    ).toHaveCount(0);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'oversized.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(6 * 1024 * 1024, 0),
    });
    await expect(page.getByText('File must not exceed 5 MB.')).toBeVisible();

    await fileInput.setInputFiles({
      name: 'photo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('not a real pdf binary header', 'utf8'),
    });
    await page.getByRole('button', { name: 'Upload Document' }).click();
    await expect(
      page.getByText('File must be a genuine PDF, JPG or PNG'),
    ).toBeVisible();

    await typeSelect.selectOption('CITIZENSHIP');
    await fileInput.setInputFiles({
      name: 'citizenship-scan.pdf',
      mimeType: 'application/pdf',
      buffer: TINY_PDF,
    });
    await page.getByRole('button', { name: 'Upload Document' }).click();
    await expect(page.getByText('citizenship-scan.pdf')).toBeVisible();

    await typeSelect.selectOption('LAND_CERTIFICATE');
    await fileInput.setInputFiles({
      name: 'lalpurja-scan.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    await page.getByRole('button', { name: 'Upload Document' }).click();
    await expect(page.getByText('lalpurja-scan.png')).toBeVisible();

    // Verified account cannot delete uploaded docs and sees API error message
    await page.getByRole('button', { name: 'Delete' }).first().click();
    const verifiedConfirm = page.getByRole('button', { name: 'Confirm Delete' });
    await verifiedConfirm.waitFor({ state: 'visible' });
    await verifiedConfirm.scrollIntoViewIfNeeded();
    const vBox = await verifiedConfirm.boundingBox();
    expect(vBox).not.toBeNull();
    await page.mouse.move(vBox!.x + vBox!.width / 2, vBox!.y + vBox!.height / 2);
    await page.mouse.down();
    await expect(verifiedConfirm).toHaveAttribute('data-hold-state', 'holding');
    await expect(
      page.getByText(/Verified accounts cannot delete documents/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await page.mouse.up();
    await page.getByRole('button', { name: 'Cancel' }).click();

    // 4. Document proxy headers (nosniff + sandbox CSP + private, no-store) & product image nosniff
    const viewHref = await page
      .getByRole('link', { name: 'View', exact: true })
      .first()
      .getAttribute('href');
    expect(viewHref).toMatch(/^\/api\/proxy\/users\/documents\/\d+\/file$/);

    const docRes = await page.request.get(viewHref!);
    expect(docRes.status()).toBe(200);
    expect(docRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(docRes.headers()['content-security-policy']).toBe(
      "default-src 'none'; sandbox",
    );
    expect(docRes.headers()['cache-control']).toBe('private, no-store');

    const prodRes = await page.request.get(
      `http://localhost:3000/api/v1/products/${fixture.discountedProductId}`,
    );
    const prodJson = (await prodRes.json()) as {
      data?: { imageUrl?: string | null };
    };
    const imgName = prodJson.data?.imageUrl?.split('/').pop();
    if (imgName) {
      const imgProxyRes = await page.request.get(
        `/api/proxy/products/images/${imgName}`,
      );
      expect(imgProxyRes.status()).toBe(200);
      expect(imgProxyRes.headers()['x-content-type-options']).toBe('nosniff');
      expect(imgProxyRes.headers()['content-security-policy']).toBeUndefined();
    }

    // 5. Kathmandu farmer receives 403 for Bharatpur farmer document via proxy
    const ktmCtx = await browser.newContext();
    const ktmPage = await ktmCtx.newPage();
    await loginInBrowser(ktmPage, 'farmer.ktm@agrosadhan.com');
    const forbiddenDocRes = await ktmPage.request.get(viewHref!);
    expect(forbiddenDocRes.status()).toBe(403);
    await ktmCtx.close();
  });

  test('pending farmer sees pending state, unattached delete succeeds, and apply blocks with fix links', async ({
    browser,
    request,
  }) => {
    const suffix = `${Date.now()}`.slice(-6);
    const phone = `9822${suffix}`;
    const email = `pending.farmer.${suffix}@example.com`;
    createdEmails.push(email);

    const apiUrl =
      process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
    const regRes = await request.post(`${apiUrl}/auth/register`, {
      data: {
        name: 'Sita Gurung',
        email,
        phone,
        password: 'FarmerPass123',
        role: 'FARMER',
        wardId: fixture.bharatpurWard2Id,
        citizenshipNumber: '42-01-75-55555',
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

    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await loginInBrowser(page, email, 'FarmerPass123');

    await page.goto('/en/farmer');
    await expect(
      page.getByRole('heading', { level: 1, name: /pending/i }),
    ).toBeVisible();

    await page.goto(`/en/farmer/apply/${fixture.wardSchemeId}`);
    await expect(
      page.getByText(
        'Your account is awaiting municipal document review before you can apply.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Check Status' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Upload Documents' }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Review & Submit Claim' }),
    ).toHaveCount(0);

    // Upload unattached doc as unverified/pending farmer and delete it cleanly
    await page.goto('/en/farmer/documents');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'temp-pending-scan.pdf',
      mimeType: 'application/pdf',
      buffer: TINY_PDF,
    });
    await page.getByRole('button', { name: 'Upload Document' }).click();
    await expect(page.getByText('temp-pending-scan.pdf')).toBeVisible();

    await page.getByRole('button', { name: 'Delete' }).first().click();
    const pendingConfirm = page.getByRole('button', { name: 'Confirm Delete' });
    const pBox = await pendingConfirm.boundingBox();
    expect(pBox).not.toBeNull();
    await page.mouse.move(pBox!.x + pBox!.width / 2, pBox!.y + pBox!.height / 2);
    await page.mouse.down();
    await expect(pendingConfirm).toHaveAttribute('data-hold-state', 'holding');
    await expect(
      page.getByText('Document deleted successfully.'),
    ).toBeVisible();
    await page.mouse.up();
    await expect(page.getByText('temp-pending-scan.pdf')).toHaveCount(0);

    await ctx.close();
  });
});
