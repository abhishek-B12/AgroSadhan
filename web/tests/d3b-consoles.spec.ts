import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { loginInBrowser } from './farmer-portal-helpers';
import { holdConfirmByKeyboard } from './hold-helpers';
import { clearRateLimits } from './officer-cleanup';
import { apiLoginToken, createGeoAndCatalogIds } from './officer-fixtures';

const SHOT_DIR = path.resolve(__dirname, '../../design-review/d3b');
const API_URL = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';

test.describe('D3b Console Flows, Accessibility, BS Dates, and Screenshots', () => {
  test.beforeAll(() => {
    clearRateLimits();
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test.afterAll(() => {
    clearRateLimits();
  });

  test('unread notification dot appears and clears on bell update event', async ({
    page,
  }) => {
    let mockedUnread = 2;
    await page.route('**/api/proxy/notifications/unread-count', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { unreadCount: mockedUnread } }),
      });
    });

    await loginInBrowser(page, 'vendor@agrosadhan.com');
    await page.goto('/en/vendor');
    const dot = page.getByTestId('header-unread-dot');
    await expect(dot).toBeVisible();

    mockedUnread = 0;
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('ag-notifications-updated'));
    });
    await expect(dot).toHaveCount(0);
  });

  test('vendor undo restores product and page leave commits delete', async ({
    page,
    request,
  }) => {
    const token = await apiLoginToken(request, 'vendor@agrosadhan.com');
    const geo = await createGeoAndCatalogIds(request);
    const title = `D3b Undo Item ${Date.now().toString().slice(-5)}`;
    const createRes = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        title,
        description: 'Temp product for undo and unload delete verification.',
        price: 100,
        discountPercent: 0,
        stockQuantity: 10,
        categoryId: geo.categoryId,
        unitId: geo.unitId,
      },
    });
    expect(createRes.ok()).toBeTruthy();
    const createdId = (await createRes.json()).data.id as number;

    await loginInBrowser(page, 'vendor@agrosadhan.com');
    await page.goto('/en/vendor/products');
    const row = page.locator(`tbody tr[data-vendor-product-id="${createdId}"]`);
    await expect(row).toBeVisible();

    // 1. Delete with keyboard hold -> Undo restores in place
    await row.getByRole('button', { name: 'Delete' }).click();
    const holdBtn = page.getByRole('dialog').getByRole('button', { name: 'Confirm Delete' });
    await holdConfirmByKeyboard(page, holdBtn);
    await expect(page.getByText(/Undo within 5 s/i)).toBeVisible();
    await expect(row).toHaveCount(0);

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(row).toBeVisible();

    // 2. Delete again -> leave page during undo window -> DELETE commits
    await row.getByRole('button', { name: 'Delete' }).click();
    await holdConfirmByKeyboard(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Confirm Delete' }),
    );
    await expect(page.getByText(/Undo within 5 s/i)).toBeVisible();
    await page.goto('/en/vendor');
    await page.waitForTimeout(800);

    const checkRes = await request.get(`${API_URL}/products/${createdId}`);
    expect(checkRes.status()).toBe(404);
  });

  test('admin hold confirm works by keyboard on category delete modal', async ({
    page,
  }) => {
    const catName = `D3bTempCat${Date.now().toString().slice(-4)}`;
    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    await page.goto('/en/admin/categories');
    await page.getByRole('button', { name: 'Add Category' }).click();
    const createModal = page.getByRole('dialog');
    await createModal.getByLabel('Category Name').fill(catName);
    await createModal.getByLabel('Description').fill('Temp for keyboard hold check');
    await createModal.getByRole('button', { name: 'Create Category' }).click();

    const row = page.locator('tbody tr', { hasText: catName }).first();
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Delete' }).click();
    await holdConfirmByKeyboard(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Delete Category' }),
    );
    await expect(page.locator('tbody tr', { hasText: catName })).toHaveCount(0);
  });

  test('officer shortcuts j, k, / work and stay off when input has focus', async ({
    page,
  }) => {
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    await page.goto('/en/officer/claims');
    await expect(page.getByText(/Keys: j\/k move row/i)).toBeVisible();

    await page.keyboard.press('/');
    const searchInput = page.locator('#officer-claims-search');
    await expect(searchInput).toBeFocused();
    await page.keyboard.type('jk');
    await expect(searchInput).toHaveValue('jk');
    await searchInput.blur();

    const rows = page.locator('tbody tr[data-claim-id]');
    if ((await rows.count()) > 0) {
      await page.keyboard.press('j');
      await expect(rows.nth(0)).toHaveAttribute('data-row-focused', 'true');
      await page.keyboard.press('k');
      await expect(rows.nth(0)).toHaveAttribute('data-row-focused', 'true');
    }
  });

  test('BS date appears first in console tables and no 375px horizontal overflow in en/ne', async ({
    page,
  }) => {
    const consoleChecks: Array<{ login: string; paths: string[] }> = [
      { login: 'vendor@agrosadhan.com', paths: ['/vendor', '/vendor/products'] },
      {
        login: 'officer@agrosadhan.gov.np',
        paths: ['/officer', '/officer/claims', '/officer/verifications', '/officer/schemes', '/officer/vouchers'],
      },
      {
        login: 'admin@agrosadhan.gov.np',
        paths: ['/admin', '/admin/users', '/admin/officers', '/admin/vendors', '/admin/categories', '/admin/moderation'],
      },
    ];

    for (const group of consoleChecks) {
      await loginInBrowser(page, group.login);
      for (const locale of ['en', 'ne'] as const) {
        await page.setViewportSize({ width: 375, height: 812 });
        for (const p of group.paths) {
          await page.goto(`/${locale}${p}`);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(overflow, `${locale}${p} overflow at 375px`).toBeLessThanOrEqual(1);
          const slug = p.replace(/^\//, '').replace(/\//g, '-') || 'home';
          await page.screenshot({
            path: path.join(SHOT_DIR, `${slug}-${locale}-375.png`),
            fullPage: false,
          });
        }

        await page.setViewportSize({ width: 1280, height: 800 });
        for (const p of group.paths) {
          await page.goto(`/${locale}${p}`);
          const slug = p.replace(/^\//, '').replace(/\//g, '-') || 'home';
          await page.screenshot({
            path: path.join(SHOT_DIR, `${slug}-${locale}-1280.png`),
            fullPage: false,
          });
        }
      }
    }

    // Check BS date first in admin users table (always has seeded rows)
    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    await page.goto('/en/admin/users');
    const dateCellText = await page.locator('tbody tr').first().locator('td').nth(5).innerText();
    expect(dateCellText).toMatch(/(Baisakh|Jestha|Ashadh|Shrawan|Bhadra|Ashwin|Kartik|Mangsir|Poush|Magh|Falgun|Chaitra)/);
  });

  test('three Nepali console pages have zero hydration warnings', async ({
    page,
  }) => {
    const warnings: string[] = [];
    page.on('console', (msg) => {
      const text = msg.text();
      if (/hydrat/i.test(text)) {
        warnings.push(text);
      }
    });

    await loginInBrowser(page, 'vendor@agrosadhan.com');
    await page.goto('/ne/vendor/products');
    await page.waitForLoadState('networkidle');

    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    await page.goto('/ne/officer/claims');
    await page.waitForLoadState('networkidle');

    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    await page.goto('/ne/admin/users');
    await page.waitForLoadState('networkidle');

    expect(warnings, `Hydration warnings: ${warnings.join('; ')}`).toHaveLength(0);
  });
});
