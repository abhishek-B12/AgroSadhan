import { expect, test } from '@playwright/test';
import { loginInBrowser } from './farmer-portal-helpers';

const ADMIN_ROUTES = [
  '/en/admin',
  '/en/admin/users',
  '/en/admin/officers',
  '/en/admin/vendors',
  '/en/admin/categories',
  '/en/admin/moderation',
];

const NEPALI_ADMIN_ROUTES = [
  '/ne/admin',
  '/ne/admin/users',
  '/ne/admin/officers',
  '/ne/admin/vendors',
  '/ne/admin/categories',
  '/ne/admin/moderation',
];

test.describe('AgroSadhan Admin Access Guards & Mobile Layout', () => {
  test('unauthenticated guest redirects to login with next param on admin routes', async ({
    page,
  }) => {
    await page.goto('/en/admin/users');
    await page.waitForURL(/\/en\/login\?next=%2Fen%2Fadmin%2Fusers/);
  });

  test('non-admin roles (FARMER, VENDOR, OFFICER) land on forbidden across all admin routes', async ({
    browser,
  }) => {
    const accounts = ['farmer@agrosadhan.com', 'vendor@agrosadhan.com', 'officer@agrosadhan.gov.np'];
    for (const email of accounts) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await loginInBrowser(page, email);
      for (const route of ADMIN_ROUTES) {
        await page.goto(route);
        await page.waitForURL(/\/en\/forbidden/);
      }
      await ctx.close();
    }
  });

  test('all English and Nepali admin pages render at 375px with zero horizontal overflow or console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 375, height: 812 });
    await loginInBrowser(page, 'admin@agrosadhan.gov.np');

    for (const route of [...ADMIN_ROUTES, ...NEPALI_ADMIN_ROUTES]) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on ${route}`).toBe(false);
    }

    expect(errors).toEqual([]);
  });
});
