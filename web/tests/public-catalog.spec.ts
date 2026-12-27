import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { PublicCatalogFixture } from './public-catalog-helpers';

const FIXTURE_FILE = path.resolve(
  __dirname,
  '../test-results/catalog-fixture.json',
);

let fixture: PublicCatalogFixture;

function trackExternalRequests(page: Page): string[] {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (
      !url.startsWith('http://localhost:3001') &&
      !url.startsWith('http://127.0.0.1:3001') &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:')
    ) {
      external.push(url);
    }
  });
  return external;
}

test.describe('AgroSadhan Public Catalog Pages', () => {
  test.beforeAll(async () => {
    const raw = await fs.readFile(FIXTURE_FILE, 'utf8');
    fixture = JSON.parse(raw) as PublicCatalogFixture;
  });

  test('home loads in en and ne with categories, live schemes, products, no fixed rates, and no external hosts', async ({
    page,
  }) => {
    const external = trackExternalRequests(page);

    for (const locale of ['en', 'ne'] as const) {
      await page.goto(`/${locale}`);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(
        page.getByText(`Irrigant Grants ${fixture.runId}`).first(),
      ).toBeVisible();
      await expect(page.getByText(fixture.liveSchemeTitle)).toBeVisible();
      await expect(
        page.getByText(fixture.discountedProductTitle),
      ).toBeVisible();

      const heroText = await page
        .locator('section')
        .first()
        .locator('> div')
        .first()
        .innerText();
      expect(heroText).not.toMatch(/\d+%/);
      const howSection = await page.locator('section').nth(1).innerText();
      expect(howSection).not.toMatch(/\d+%/);
    }

    expect(external).toEqual([]);
  });

  test('marketplace filters via URL, shows empty state, ignores bad params, switches subsidy, and paginates', async ({
    page,
  }) => {
    const external = trackExternalRequests(page);
    await page.goto('/en/marketplace');

    await page
      .getByLabel('Keyword search')
      .fill(fixture.discountedProductTitle);
    await page
      .getByLabel('Category')
      .selectOption(String(fixture.liveCategoryId));
    await page.getByRole('button', { name: 'More filters' }).click();
    await page.getByLabel('Min price (Rs.)').fill('3500');
    await page.getByLabel('Max price (Rs.)').fill('4500');
    await page.getByRole('button', { name: 'Apply filters' }).click();

    await expect(page).toHaveURL(/search=Solar\+Drip\+Kit/);
    await expect(page).toHaveURL(
      new RegExp(`categoryId=${fixture.liveCategoryId}`),
    );
    await expect(page.getByText(fixture.discountedProductTitle)).toBeVisible();
    await expect(page.getByText(fixture.noSchemeProductTitle)).toHaveCount(0);

    // Bad query values are ignored gracefully and empty state renders for nonsense search
    await page.goto(
      '/en/marketplace?minPrice=-50&page=notanumber&search=zzzznosuchtool999',
    );
    await expect(
      page.getByText('No products match your filters'),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Reset filters' }).click();
    await expect(page).toHaveURL(/\/en\/marketplace$/);

    // Pagination changes URL to page=2 cleanly
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/marketplace\?page=2$/);

    // Subsidy available switch retains only categories with live schemes
    await page.goto('/en/marketplace');
    await page.getByRole('switch', { name: 'Subsidy available' }).click();
    await expect(page).toHaveURL(/subsidyAvailable=true/);
    await expect(page.getByText(fixture.discountedProductTitle)).toBeVisible();
    await expect(page.getByText(fixture.noSchemeProductTitle)).toHaveCount(0);

    expect(external).toEqual([]);
  });

  test('product detail shows discounted pricing, proxied image, SVG placeholder, flagged 404, and estimate panel roles', async ({
    page,
    browser,
  }) => {
    const external = trackExternalRequests(page);

    // 1. Guest view on discounted product with uploaded PNG + live scheme
    await page.goto(`/en/marketplace/${fixture.discountedProductId}`);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: fixture.discountedProductTitle,
      }),
    ).toBeVisible();
    await expect(page.getByText('Rs. 3,600.00')).toBeVisible();
    await expect(page.locator('s', { hasText: 'Rs. 4,000.00' })).toBeVisible();
    await expect(
      page.getByText('Estimate', { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText(
        'Estimates apply only to farmers registered in this municipality.',
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        'Estimates use the product price. The official amount appears on your voucher after approval.',
      ),
    ).toBeVisible();

    const img = page.locator('img').first();
    await expect(img).toHaveAttribute(
      'src',
      /\/api\/proxy\/products\/images\/[a-f0-9]{32}\.png$/,
    );
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);

    const guestApply = page
      .getByRole('link', { name: 'Apply for Subsidy' })
      .first();
    const expectedNext = encodeURIComponent(
      `/en/farmer/apply/${fixture.liveSchemeId}`,
    );
    await expect(guestApply).toHaveAttribute(
      'href',
      `/en/login?next=${expectedNext}`,
    );

    // 2. No-scheme product shows empty scheme message and SVG placeholder
    await page.goto(`/en/marketplace/${fixture.noSchemeProductId}`);
    await expect(
      page.getByText('No active scheme covers this category right now.'),
    ).toBeVisible();
    await expect(page.getByTestId('product-placeholder')).toBeVisible();

    // 3. Flagged product returns 404
    const flaggedRes = await page.goto(
      `/en/marketplace/${fixture.flaggedProductId}`,
    );
    expect(flaggedRes?.status()).toBe(404);
    expect(external).toEqual([]);

    // 4. Farmer session sees "Your municipality" badge first and direct apply link
    const farmerCtx = await browser.newContext();
    const farmerPage = await farmerCtx.newPage();
    const farmerLogin = await farmerPage.request.post('/api/session', {
      headers: { Origin: 'http://localhost:3001' },
      data: { identifier: 'farmer@agrosadhan.com', password: 'password123' },
    });
    expect(farmerLogin.status()).toBe(200);
    await farmerPage.goto(`/en/marketplace/${fixture.discountedProductId}`);
    await expect(
      farmerPage.getByText('Your municipality', { exact: true }).first(),
    ).toBeVisible();
    await expect(
      farmerPage.getByRole('link', { name: 'Apply for Subsidy' }).first(),
    ).toHaveAttribute('href', `/en/farmer/apply/${fixture.liveSchemeId}`);
    await farmerCtx.close();

    // 5. Vendor session sees zero apply links
    const vendorCtx = await browser.newContext();
    const vendorPage = await vendorCtx.newPage();
    const vendorLogin = await vendorPage.request.post('/api/session', {
      headers: { Origin: 'http://localhost:3001' },
      data: { identifier: 'vendor@agrosadhan.com', password: 'password123' },
    });
    expect(vendorLogin.status()).toBe(200);
    await vendorPage.goto(`/en/marketplace/${fixture.discountedProductId}`);
    await expect(
      vendorPage.getByRole('link', { name: 'Apply for Subsidy' }),
    ).toHaveCount(0);
    await vendorCtx.close();
  });

  test('subsidy list filters on server and expired scheme detail shows disabled apply with reason', async ({
    page,
  }) => {
    const external = trackExternalRequests(page);

    await page.goto(
      `/en/subsidies?search=${encodeURIComponent(fixture.liveSchemeTitle)}`,
    );
    await expect(page.getByText(fixture.liveSchemeTitle)).toBeVisible();

    await page.goto(`/en/subsidies/${fixture.expiredSchemeId}`);
    await expect(
      page.getByRole('heading', { level: 1, name: fixture.expiredSchemeTitle }),
    ).toBeVisible();
    await expect(page.getByText('Who Can Apply')).toBeVisible();
    await expect(page.getByText('Documents You Need')).toBeVisible();
    await expect(
      page.getByText(
        'Applications are unavailable because the deadline has passed.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Applications Unavailable' }),
    ).toBeDisabled();

    expect(external).toEqual([]);
  });

  test('no public page overflows horizontally at 375px viewport', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const urls = [
      '/en',
      '/ne',
      '/en/marketplace',
      `/en/marketplace/${fixture.discountedProductId}`,
      '/en/subsidies',
      `/en/subsidies/${fixture.liveSchemeId}`,
    ];

    for (const url of urls) {
      await page.goto(url);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, url).toBeLessThanOrEqual(0);
    }

    await page.goto('/en/marketplace');
    const toggleBtn = page.getByRole('button', { name: 'Show filters' });
    await expect(toggleBtn).toBeVisible();
    await toggleBtn.click();
    await expect(page.getByLabel('Keyword search')).toBeVisible();
  });
});
