import { expect, test } from '@playwright/test';
import { getDbBaselineSnapshot, loadFixtureJson } from './farmer-portal-helpers';
import { holdConfirmButton } from './hold-helpers';
import {
  cleanupVendorTestArtifacts,
  listStoredImageFiles,
  loginUiSession,
  proxyAdminModeration,
  VALID_PNG,
} from './vendor-portal-helpers';

const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('AgroSadhan Verified Vendor Flows', () => {
  let maxNotifIdBefore = 0;
  let fixture: Awaited<ReturnType<typeof loadFixtureJson>>;
  const createdProductIds: number[] = [];

  test.beforeAll(async () => {
    maxNotifIdBefore = getDbBaselineSnapshot().maxNotifId;
    fixture = await loadFixtureJson();
  });

  test.afterAll(() => {
    cleanupVendorTestArtifacts({
      createdProductIds,
      tempEmails: [],
      tempPhones: [],
      maxNotifIdBefore,
      resetSeedVendorProfile: {
        businessName: 'Chitwan AgroSadhan Utility Suppliers',
        panNumber: '601234567',
        shopAddress: 'Bharatpur-1, Narayangarh, Chitwan',
        description:
          'Premier supplier of quality farm inputs, certified seeds, machinery, and organic fertilizers.',
      },
    });
  });

  test('verified vendor lifecycle: dashboard, validation, create+image retry, revalidation, flag/unflag, profile, and delete', async ({
    page,
    browser,
  }) => {
    test.setTimeout(90_000);
    await loginUiSession(page, 'vendor@agrosadhan.com');

    // 1. Overview stats, verification card, and subnav aria-current
    await page.goto('/en/vendor');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Vendor Portal' }),
    ).toBeVisible();
    await expect(page.getByText('Verified', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Inventory Snapshot' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // 2. Create product: invalid price error, 4 MB file blocked in browser, spoofed photo.png shows server error & retry succeeds
    await page.goto('/en/vendor/products/new');
    const uniqueTitle = `Vendor Solar Thresher ${RUN_ID}`;
    await page.locator('#product-title').fill(uniqueTitle);
    await page
      .locator('#product-description')
      .fill('Heavy duty solar powered grain thresher built for smallholders.');
    await page.locator('#product-price').fill('10.123');
    await page.locator('#product-discount').fill('15');
    await page.locator('#product-stock').fill('18');
    await page.getByRole('button', { name: 'Save Product' }).click();
    await expect(
      page.getByText(
        'Price must be a positive number with at most 2 decimal places.',
      ),
    ).toBeVisible();

    await page.locator('#product-price').fill('2000');
    await expect(page.getByTestId('selling-price-preview')).toHaveText(
      'Rs. 1,700.00',
    );

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'oversized.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(4 * 1024 * 1024, 0),
    });
    await expect(page.getByText('Image must not exceed 3 MB.')).toBeVisible();

    await fileInput.setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from('spoofed text payload inside png file', 'utf8'),
    });

    await page.getByRole('button', { name: 'Save Product' }).click();
    await expect(page).toHaveURL(/\/en\/vendor\/products\/\d+\/edit$/);
    const createdId = Number(page.url().match(/\/products\/(\d+)\/edit$/)?.[1]);
    expect(createdId).toBeGreaterThan(0);
    createdProductIds.push(createdId);

    await expect(
      page.getByText('Image must be a genuine JPG, PNG or WebP'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Retry Upload' }),
    ).toBeVisible();

    await fileInput.setInputFiles({
      name: 'valid-thresher.png',
      mimeType: 'image/png',
      buffer: VALID_PNG,
    });
    await page.getByRole('button', { name: 'Upload Image' }).click();
    await expect(
      page.getByText('Product image uploaded cleanly.'),
    ).toBeVisible();

    const filesAfterUpload = await listStoredImageFiles();
    expect(filesAfterUpload.length).toBeGreaterThan(0);

    // 3. Product appears on vendor list with uploaded image and in public marketplace after proxy revalidation
    await page.goto('/en/vendor/products');
    const table = page.locator('table');
    await expect(table.getByText(uniqueTitle)).toBeVisible();
    await expect(table.getByText('Rs. 1,700.00')).toBeVisible();
    const listImg = table.locator('tr', { hasText: uniqueTitle }).locator('img');
    await expect(listImg).toHaveAttribute(
      'src',
      /\/api\/proxy\/products\/images\/[a-f0-9]{32}\.png$/,
    );

    await page.goto(`/en/marketplace?search=${encodeURIComponent(uniqueTitle)}`);
    await expect(page.getByText(uniqueTitle).first()).toBeVisible();

    // 4. Admin flags product via proxy -> vendor list, overview banner, edit warning card, 404 public, EN/NE notifications
    const flagReval = await proxyAdminModeration(
      browser,
      'flag',
      createdId,
      'Misleading wattage label',
    );
    expect(flagReval).toBe('products');

    await page.goto('/en/vendor');
    await expect(
      page.getByText(/2 listing\(s\) flagged and hidden from search/i),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Review Flagged Products' }).click();
    await expect(page).toHaveURL(/\/en\/vendor\/products\?status=flagged$/);
    const flaggedRow = page.locator('tbody tr', { hasText: uniqueTitle });
    await expect(flaggedRow.getByText('Flagged', { exact: true })).toBeVisible();
    await expect(
      flaggedRow.getByText(/Moderation reason: Misleading wattage label/),
    ).toBeVisible();

    await page.goto(`/en/vendor/products/${createdId}/edit`);
    await expect(
      page.getByText(
        'The listing stays hidden until a Central Admin lifts the flag. Contact the helpline listed in the footer.',
      ),
    ).toBeVisible();

    const pubFlagged = await page.goto(`/en/marketplace/${createdId}`);
    expect(pubFlagged?.status()).toBe(404);

    await page.goto('/en/account/notifications');
    await expect(
      page.getByText(/was flagged: Misleading wattage label/i).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Open' }).first(),
    ).toHaveAttribute('href', /\/vendor\/products$/);

    await page.goto('/ne/account/notifications');
    await expect(
      page.getByText(/फ्ल्याग गरिएको छ: Misleading wattage label/).first(),
    ).toBeVisible();

    // 5. Admin unflags -> public page returns 200 and EN/NE unflag notification renders
    await proxyAdminModeration(browser, 'unflag', createdId);
    const pubRestored = await page.goto(`/en/marketplace/${createdId}`);
    expect(pubRestored?.status()).toBe(200);
    await page.goto('/en/account/notifications');
    await expect(
      page.getByText(/was unflagged and is public again/i).first(),
    ).toBeVisible();
    await page.goto('/ne/account/notifications');
    await expect(
      page.getByText(/फ्ल्याग हटाइएको छ र पुनः सार्वजनिक गरिएको छ/).first(),
    ).toBeVisible();

    // 6. Edit price, inspect shop profile & vendor documents (single type), then delete product + stored image
    await page.goto(`/en/vendor/products/${createdId}/edit`);
    await page.locator('#product-price').fill('2400');
    await page.getByRole('button', { name: 'Update Product' }).click();
    await expect(page).toHaveURL(/\/en\/vendor\/products$/);
    await expect(
      page.locator('tbody tr', { hasText: uniqueTitle }).getByText('Rs. 2,040.00'),
    ).toBeVisible();

    await page.goto('/en/vendor/documents');
    const docTypeSelect = page.getByLabel(/Document Type/);
    await expect(docTypeSelect.locator('option')).toHaveCount(1);
    await expect(
      docTypeSelect.locator('option[value="BUSINESS_REGISTRATION"]'),
    ).toHaveCount(1);

    await page.goto('/en/vendor/profile');
    await expect(page.locator('#vendor-business-name')).toHaveValue(
      'Chitwan AgroSadhan Utility Suppliers',
    );
    await expect(page.getByText('Suresh Adhikari').first()).toBeVisible();
    await page.locator('#vendor-shop-address').fill('Bharatpur-2, Hakimchowk');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Shop profile updated cleanly.')).toBeVisible();

    await page.goto('/en/vendor/products');
    const row = page.locator('tbody tr', { hasText: uniqueTitle }).first();
    await row.getByRole('button', { name: 'Delete' }).click();
    await holdConfirmButton(
      page,
      page.getByRole('button', { name: 'Confirm Delete' }),
    );
    await expect(page.getByText(/Undo within 5 s/i)).toBeVisible();
    await expect(page.getByText('Product removed successfully.')).toBeVisible({
      timeout: 10_000,
    });

    const storedAfterDelete = await listStoredImageFiles();
    const seededProduct = await page.request.get(
      `http://localhost:3000/api/v1/products/${fixture.discountedProductId}`,
    );
    const seededImgName = (
      (await seededProduct.json()) as { data?: { imageUrl?: string | null } }
    ).data?.imageUrl
      ?.split('/')
      .pop();
    expect(storedAfterDelete.filter((f) => f !== seededImgName)).toEqual([]);
  });
});
