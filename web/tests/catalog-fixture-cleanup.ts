import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { APIRequestContext } from '@playwright/test';

const REPO_ROOT = path.resolve(__dirname, '../..');

const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

export async function apiLogin(
  request: APIRequestContext,
  apiUrl: string,
  identifier: string,
  password: string,
): Promise<string> {
  const res = await request.post(`${apiUrl}/auth/login`, {
    data: { identifier, password },
  });
  if (!res.ok()) {
    throw new Error(`Login failed for ${identifier}: ${res.status()}`);
  }
  const body = (await res.json()) as { data?: { accessToken?: string } };
  const token = body.data?.accessToken;
  if (!token) {
    throw new Error(`Missing accessToken for ${identifier}`);
  }
  return token;
}

export async function postForId(
  request: APIRequestContext,
  url: string,
  token: string,
  data: Record<string, unknown>,
  label: string,
): Promise<number> {
  const res = await request.post(url, {
    headers: { Authorization: `Bearer ${token}` },
    data,
  });
  if (!res.ok()) {
    throw new Error(`${label} failed: ${res.status()} ${await res.text()}`);
  }
  return ((await res.json()) as { data: { id: number } }).data.id;
}

export async function seedFixtureProducts(
  request: APIRequestContext,
  opts: {
    apiUrl: string;
    runId: string;
    adminToken: string;
    vendorToken: string;
    liveCategoryId: number;
    noSchemeCategoryId: number;
    bagUnitId: number;
  },
) {
  const fillerProductIds: number[] = [];
  for (let i = 1; i <= 12; i++) {
    const fillerId = await postForId(
      request,
      `${opts.apiUrl}/products`,
      opts.vendorToken,
      {
        title: `Catalog Pagination Unit ${opts.runId}-${i}`,
        description: 'Verification filler listing for pagination checks.',
        categoryId: opts.liveCategoryId,
        unitId: opts.bagUnitId,
        price: 1500 + i * 10,
        discountPercent: 0,
        stockQuantity: 20,
      },
      `Create filler product ${i}`,
    );
    fillerProductIds.push(fillerId);
  }

  const discountedProductTitle = `Solar Drip Kit ${opts.runId}`;
  const discountedProductId = await postForId(
    request,
    `${opts.apiUrl}/products`,
    opts.vendorToken,
    {
      title: discountedProductTitle,
      description:
        'Pressurized drip irrigation assembly designed for vegetable plots.',
      categoryId: opts.liveCategoryId,
      unitId: opts.bagUnitId,
      price: 4000,
      discountPercent: 10,
      stockQuantity: 8,
    },
    'Create discounted product',
  );

  const uploadRes = await request.post(
    `${opts.apiUrl}/products/${discountedProductId}/image`,
    {
      headers: { Authorization: `Bearer ${opts.vendorToken}` },
      multipart: {
        file: {
          name: 'drip-kit.png',
          mimeType: 'image/png',
          buffer: TINY_PNG,
        },
      },
    },
  );
  if (!uploadRes.ok()) {
    throw new Error(`Upload product image failed: ${uploadRes.status()}`);
  }

  const noSchemeProductTitle = `Forged Garden Hoe ${opts.runId}`;
  const noSchemeProductId = await postForId(
    request,
    `${opts.apiUrl}/products`,
    opts.vendorToken,
    {
      title: noSchemeProductTitle,
      description: 'Tempered steel manual hoe for raised soil beds.',
      categoryId: opts.noSchemeCategoryId,
      unitId: opts.bagUnitId,
      price: 1200,
      discountPercent: 0,
      stockQuantity: 25,
    },
    'Create plain product',
  );

  const flaggedProductId = await postForId(
    request,
    `${opts.apiUrl}/products`,
    opts.vendorToken,
    {
      title: `Flagged Probe Item ${opts.runId}`,
      description: 'Temporary product created solely to verify flagged 404.',
      categoryId: opts.noSchemeCategoryId,
      unitId: opts.bagUnitId,
      price: 500,
      discountPercent: 0,
      stockQuantity: 3,
    },
    'Create flagged probe',
  );
  const preFlagScript = `
    require('dotenv/config');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      const top = await p.notification.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
      console.log(String(top?.id ?? 0));
      await p.$disconnect();
    })();
  `;
  const preFlagMaxNotifId = Number.parseInt(
    execFileSync('node', ['-e', preFlagScript], { cwd: REPO_ROOT, encoding: 'utf8' }).trim(),
    10,
  ) || 0;

  const sessionRes = await request.post('/api/session', {
    headers: { Origin: 'http://localhost:3001' },
    data: { identifier: 'admin@agrosadhan.gov.np', password: 'password123' },
  });
  const flagRes = sessionRes.ok()
    ? await request.patch(`/api/proxy/admin/products/${flaggedProductId}/flag`, {
        headers: { Origin: 'http://localhost:3001' },
        data: { reason: 'Temporary Playwright E2E moderation test' },
      })
    : await request.patch(`${opts.apiUrl}/admin/products/${flaggedProductId}/flag`, {
        headers: { Authorization: `Bearer ${opts.adminToken}` },
        data: { reason: 'Temporary Playwright E2E moderation test' },
      });
  if (sessionRes.ok()) {
    await request.delete('/api/session', {
      headers: { Origin: 'http://localhost:3001' },
    });
  }
  if (!flagRes.ok()) {
    throw new Error(`Flag product failed: ${flagRes.status()}`);
  }

  // Remove notifications triggered solely by the catalog fixture flag probe
  const clearFlagNotifs = `
    require('dotenv/config');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      await new Promise((r) => setTimeout(r, 250));
      await p.notification.deleteMany({ where: { id: { gt: ${preFlagMaxNotifId} } } });
      await p.$disconnect();
    })();
  `;
  execFileSync('node', ['-e', clearFlagNotifs], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });

  return {
    fillerProductIds,
    discountedProductId,
    discountedProductTitle,
    noSchemeProductId,
    noSchemeProductTitle,
    flaggedProductId,
  };
}

export async function removeCatalogFixtureRows(
  request: APIRequestContext,
  opts: {
    adminToken: string;
    vendorToken: string;
    productIds: number[];
    noSchemeCategoryId: number;
    liveCategoryId: number;
    schemeIds: number[];
  },
): Promise<void> {
  const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';

  const lookupScript = `
    require('dotenv/config');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      const [prods, cat] = await Promise.all([
        p.product.findMany({ where: { id: { in: ${JSON.stringify(opts.productIds)} } }, select: { id: true } }),
        p.category.findUnique({ where: { id: ${opts.noSchemeCategoryId} }, select: { id: true } }),
      ]);
      console.log(JSON.stringify({ prodIds: prods.map((x) => x.id), hasNoSchemeCat: Boolean(cat) }));
      await p.$disconnect();
    })();
  `;
  const existing = JSON.parse(
    execFileSync('node', ['-e', lookupScript], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: { ...process.env, DOTENV_CONFIG_QUIET: 'true' },
    }).trim(),
  ) as { prodIds: number[]; hasNoSchemeCat: boolean };

  for (const id of existing.prodIds) {
    await request.delete(`${apiUrl}/products/${id}`, {
      headers: { Authorization: `Bearer ${opts.vendorToken}` },
    });
  }

  if (existing.hasNoSchemeCat) {
    await request.delete(
      `${apiUrl}/admin/categories/${opts.noSchemeCategoryId}`,
      {
        headers: { Authorization: `Bearer ${opts.adminToken}` },
      },
    );
  }

  // Schemes lack a DELETE HTTP route; remove only fixture claims, schemes & live category via DB cleanup
  const cleanupScript = `
    require('dotenv/config');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      await p.subsidyApplication.deleteMany({ where: { schemeId: { in: [${opts.schemeIds.join(',')}] } } });
      await p.subsidyScheme.deleteMany({ where: { id: { in: [${opts.schemeIds.join(',')}] } } });
      await p.category.deleteMany({ where: { id: ${opts.liveCategoryId} } });
      await p.$disconnect();
    })();
  `;
  execFileSync('node', ['-e', cleanupScript], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });
}
