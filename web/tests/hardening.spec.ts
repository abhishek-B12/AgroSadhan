import { expect, test } from '@playwright/test';
import { getForwardedAddress } from '../src/lib/client-address';
import { planProxyRevalidation } from '../src/lib/proxy-revalidation';
import { clearRateLimits } from './officer-cleanup';

test.describe('AgroSadhan Web Hardening', () => {
  test.beforeAll(() => {
    clearRateLimits();
  });

  test.afterAll(() => {
    clearRateLimits();
  });
  test('getForwardedAddress respects TRUST_FORWARDED_FOR and validates IPs with net.isIP', () => {
    const prevFlag = process.env.TRUST_FORWARDED_FOR;

    try {
      delete process.env.TRUST_FORWARDED_FOR;
      expect(
        getForwardedAddress(new Headers({ 'x-forwarded-for': '203.0.113.10' })),
      ).toBeNull();

      process.env.TRUST_FORWARDED_FOR = '0';
      expect(
        getForwardedAddress(new Headers({ 'x-forwarded-for': '203.0.113.10' })),
      ).toBeNull();

      process.env.TRUST_FORWARDED_FOR = '1';
      expect(
        getForwardedAddress(
          new Headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.2' }),
        ),
      ).toBe('203.0.113.10');

      expect(
        getForwardedAddress(
          new Headers({ 'x-forwarded-for': 'not-an-ip, 198.51.100.7' }),
        ),
      ).toBe('198.51.100.7');

      expect(
        getForwardedAddress(
          new Headers({ 'x-forwarded-for': 'garbage, invalid:host' }),
        ),
      ).toBeNull();

      expect(
        getForwardedAddress(
          new Headers({ 'x-forwarded-for': '2001:db8::1, 127.0.0.1' }),
        ),
      ).toBe('2001:db8::1');

      expect(
        getForwardedAddress(new Headers({ 'x-forwarded-for': '::1' })),
      ).toBe('::1');
    } finally {
      if (prevFlag === undefined) {
        delete process.env.TRUST_FORWARDED_FOR;
      } else {
        process.env.TRUST_FORWARDED_FOR = prevFlag;
      }
    }
  });

  test('origin guard blocks evil origin with 403 and allows app origin to reach API', async ({
    request,
  }) => {
    const evilRes = await request.post('/api/session', {
      headers: {
        Origin: 'http://evil.example',
      },
      data: {
        identifier: 'origin-probe@example.com',
        password: 'WrongPassword1',
      },
    });
    expect(evilRes.status()).toBe(403);
    const evilBody = (await evilRes.json()) as {
      success: boolean;
      statusCode: number;
      error: string;
    };
    expect(evilBody.success).toBe(false);
    expect(evilBody.statusCode).toBe(403);
    expect(evilBody.error).toBe('Forbidden');

    const evilProxyRes = await request.post('/api/proxy/auth/login', {
      headers: {
        Referer: 'http://evil.example/phish',
      },
      data: {
        identifier: 'origin-probe@example.com',
        password: 'WrongPassword1',
      },
    });
    expect(evilProxyRes.status()).toBe(403);

    const sameOriginRes = await request.post('/api/session', {
      headers: {
        Origin: 'http://localhost:3001',
      },
      data: {
        identifier: `origin-ok-${Date.now()}@example.com`,
        password: 'WrongPassword1',
      },
    });
    expect(sameOriginRes.status()).toBe(401);
  });

  test('spoofed X-Forwarded-For is ignored when TRUST_FORWARDED_FOR is unset and triggers API 429 on 11th login', async ({
    request,
  }) => {
    clearRateLimits();
    try {
      const uniqueEmail = `ratelimit-xff-${Date.now()}@example.com`;
      const statuses: number[] = [];

      for (let i = 1; i <= 11; i++) {
        const res = await request.post('/api/proxy/auth/login', {
          headers: {
            Origin: 'http://localhost:3001',
            'X-Forwarded-For': `203.0.113.${i}`,
          },
          data: {
            identifier: uniqueEmail,
            password: 'WrongPassword1',
          },
        });
        statuses.push(res.status());
      }

      expect(statuses.slice(0, 10)).toEqual(Array(10).fill(401));
      expect(statuses[10]).toBe(429);
    } finally {
      clearRateLimits();
    }
  });

  test('role guards redirect guests, enforce /forbidden for wrong role, and allow seeded roles', async ({
    browser,
  }) => {
    const guestContext = await browser.newContext();
    const guestPage = await guestContext.newPage();

    await guestPage.goto('/en/farmer');
    await expect(guestPage).toHaveURL(/\/en\/login\?next=%2Fen%2Ffarmer$/);

    // Tampered cookie bypasses cookie-presence check in proxy middleware; requireRole catches it via getSession
    await guestContext.addCookies([
      {
        name: 'ag_session',
        value: 'invalid-jwt-token',
        url: 'http://localhost:3001',
      },
    ]);
    await guestPage.goto('/en/farmer?view=summary');
    await expect(guestPage).toHaveURL(
      /\/en\/login\?next=%2Fen%2Ffarmer%3Fview%3Dsummary$/,
    );

    const farmerLogin = await guestPage.request.post('/api/session', {
      headers: { Origin: 'http://localhost:3001' },
      data: {
        identifier: 'farmer@agrosadhan.com',
        password: 'password123',
      },
    });
    expect(farmerLogin.status()).toBe(200);

    await guestPage.goto('/en/farmer');
    await expect(guestPage).toHaveURL(/\/en\/farmer$/);
    await expect(
      guestPage.getByRole('heading', { level: 1, name: /verified/i }),
    ).toBeVisible();
    await expect(
      guestPage.locator('#main-content').getByText('Ram Bahadur Thapa'),
    ).toBeVisible();

    await guestPage.goto('/en/admin');
    await expect(guestPage).toHaveURL(/\/en\/forbidden$/);
    await expect(
      guestPage.getByRole('heading', { level: 1, name: 'Access denied' }),
    ).toBeVisible();
    await expect(
      guestPage.getByRole('link', { name: 'Return to Home' }),
    ).toBeVisible();

    await guestContext.close();

    const officerContext = await browser.newContext();
    const officerPage = await officerContext.newPage();
    const officerLogin = await officerPage.request.post('/api/session', {
      headers: { Origin: 'http://localhost:3001' },
      data: {
        identifier: 'officer@agrosadhan.gov.np',
        password: 'password123',
      },
    });
    expect(officerLogin.status()).toBe(200);

    const officerData = (await officerLogin.json()) as { name: string };
    await officerPage.goto('/en/officer');
    await expect(officerPage).toHaveURL(/\/en\/officer$/);
    await expect(
      officerPage.getByRole('heading', {
        level: 1,
        name: 'Municipal Officer Console',
      }),
    ).toBeVisible();
    await expect(
      officerPage.locator('#main-content').getByText(officerData.name),
    ).toBeVisible();

    await officerPage.goto('/en/account');
    await expect(officerPage).toHaveURL(/\/en\/account$/);
    await expect(
      officerPage.getByRole('heading', {
        level: 1,
        name: 'Account Workspace',
      }),
    ).toBeVisible();

    await officerContext.close();
  });

  test('proxy revalidation helper and HTTP proxy skip anonymous writes and trigger on authenticated product/subsidy writes', async ({
    request,
  }) => {
    expect(
      planProxyRevalidation({
        method: 'POST',
        targetPath: 'products',
        hasSessionCookie: false,
        upstreamOk: true,
      }),
    ).toBeNull();

    expect(
      planProxyRevalidation({
        method: 'POST',
        targetPath: 'products',
        hasSessionCookie: true,
        upstreamOk: false,
      }),
    ).toBeNull();

    expect(
      planProxyRevalidation({
        method: 'POST',
        targetPath: 'products',
        hasSessionCookie: true,
        upstreamOk: true,
      }),
    ).toEqual({
      scope: 'products',
      tags: ['products'],
      paths: ['/[locale]', '/[locale]/marketplace', '/[locale]/marketplace/[id]'],
    });

    expect(
      planProxyRevalidation({
        method: 'PATCH',
        targetPath: 'admin/products/15/flag',
        hasSessionCookie: true,
        upstreamOk: true,
      }),
    ).toEqual({
      scope: 'products',
      tags: ['products', 'product-15'],
      paths: ['/[locale]', '/[locale]/marketplace', '/[locale]/marketplace/[id]'],
    });

    const anonWriteRes = await request.post('/api/proxy/products', {
      headers: { Origin: 'http://localhost:3001' },
      data: {
        title: 'Unauthorized Probe',
        description: 'Anonymous write should never revalidate Next cache.',
        categoryId: 1,
        unitId: 1,
        price: 100,
        discountPercent: 0,
        stockQuantity: 1,
      },
    });
    expect(anonWriteRes.status()).toBe(401);
    expect(anonWriteRes.headers()['x-agrosadhan-revalidated']).toBeUndefined();
  });
});
