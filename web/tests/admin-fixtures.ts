import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, type APIRequestContext } from '@playwright/test';
import { extractOtpCode, waitForOutboxEntry } from './auth-helpers';
import {
  cleanOrphanStorageFiles,
  getTableCounts,
  type FullSuiteCounts,
} from './db-cleanup-helpers';
import { apiLoginToken, uploadApiDocument } from './officer-fixtures';

const REPO_ROOT = path.resolve(__dirname, '../..');
const API_URL = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';

function runPrismaScript(body: string): string {
  const script = `
    require('dotenv/config');
    const fs = require('node:fs');
    const path = require('node:path');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      try {
        ${body}
      } finally {
        await p.$disconnect();
      }
    })();
  `;
  return execFileSync('node', ['-e', script], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).trim();
}

export function getAdminBaselineCounts(): FullSuiteCounts {
  return getTableCounts();
}

export function getMaxNotificationId(): number {
  const raw = runPrismaScript(`
    const top = await p.notification.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
    console.log(String(top?.id ?? 0));
  `);
  return Number.parseInt(raw, 10) || 0;
}

export async function createVerifiedApiVendor(
  request: APIRequestContext,
  opts: {
    name: string;
    email: string;
    phone: string;
    wardId: number;
    citizenshipNumber: string;
    businessName: string;
    panNumber: string;
    officerToken: string;
    password?: string;
  },
): Promise<{ userId: number; token: string }> {
  const password = opts.password ?? 'VendorPass123';
  const regRes = await request.post(`${API_URL}/auth/register`, {
    data: {
      name: opts.name,
      email: opts.email,
      phone: opts.phone,
      password,
      role: 'VENDOR',
      wardId: opts.wardId,
      citizenshipNumber: opts.citizenshipNumber,
      businessName: opts.businessName,
      panNumber: opts.panNumber,
      shopAddress: 'Narayangadh Main Bazaar, Chitwan',
      vendorDescription: 'Test agricultural vendor store',
    },
  });
  expect(regRes.status()).toBe(201);

  const otpMsg = await waitForOutboxEntry(
    request,
    opts.phone,
    'otp_phone_verification',
  );
  const verifyRes = await request.post(`${API_URL}/auth/verify-otp`, {
    data: { phone: opts.phone, token: extractOtpCode(otpMsg) },
  });
  expect(verifyRes.status()).toBe(200);

  const token = await apiLoginToken(request, opts.email, password);
  const meRes = await request.get(`${API_URL}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(meRes.status()).toBe(200);
  const userId = ((await meRes.json()) as { data?: { id?: number } }).data?.id;
  if (!userId) throw new Error(`Missing vendor userId for ${opts.email}`);

  await uploadApiDocument(
    request,
    token,
    'BUSINESS_REGISTRATION',
    'biz-reg.png',
  );
  const verRes = await request.patch(
    `${API_URL}/users/${userId}/verification`,
    {
      headers: { Authorization: `Bearer ${opts.officerToken}` },
      data: { status: 'VERIFIED', notes: 'Admin spec fixture vendor verified.' },
    },
  );
  expect(verRes.status()).toBe(200);

  return { userId, token };
}

export async function createApiProduct(
  request: APIRequestContext,
  vendorToken: string,
  opts: {
    title: string;
    categoryId: number;
    unitId: number;
    price?: number;
    stockQuantity?: number;
  },
): Promise<number> {
  const res = await request.post(`${API_URL}/products`, {
    headers: { Authorization: `Bearer ${vendorToken}` },
    data: {
      title: opts.title,
      description: 'Agricultural test product created by Playwright admin fixture.',
      categoryId: opts.categoryId,
      unitId: opts.unitId,
      price: opts.price ?? 1250,
      discountPercent: 0,
      stockQuantity: opts.stockQuantity ?? 15,
    },
  });
  expect(res.status()).toBe(201);
  const id = ((await res.json()) as { data?: { id?: number } }).data?.id;
  if (!id) throw new Error(`Missing product id for ${opts.title}`);
  return id;
}

export function getSchemeRemainingQuota(schemeId: number): number {
  const raw = runPrismaScript(`
    const s = await p.subsidyScheme.findUnique({ where: { id: ${schemeId} }, select: { remainingQuota: true } });
    console.log(String(s ? Number(s.remainingQuota) : -1));
  `);
  return Number.parseInt(raw, 10);
}

export function cleanupAdminArtifactsAndAssert(opts: {
  label: string;
  beforeCounts: FullSuiteCounts;
  emails: string[];
  phones: string[];
  productIds?: number[];
  schemeIds?: number[];
  categoryNames?: string[];
  maxNotifIdBefore: number;
}): FullSuiteCounts {
  const emails = Array.from(new Set(opts.emails));
  const phones = Array.from(new Set(opts.phones));
  const productIds = Array.from(new Set(opts.productIds ?? []));
  const schemeIds = Array.from(new Set(opts.schemeIds ?? []));
  const categoryNames = Array.from(new Set(opts.categoryNames ?? []));

  runPrismaScript(`
    const emails = ${JSON.stringify(emails)};
    const phones = ${JSON.stringify(phones)};
    const productIds = ${JSON.stringify(productIds)};
    const schemeIds = ${JSON.stringify(schemeIds)};
    const categoryNames = ${JSON.stringify(categoryNames)};
    const maxNotifIdBefore = ${opts.maxNotifIdBefore};

    await new Promise((r) => setTimeout(r, 350));

    const matchedUsers = await p.user.findMany({
      where: {
        OR: [
          ...(emails.length ? [{ email: { in: emails } }] : []),
          ...(phones.length ? [{ phone: { in: phones } }] : []),
        ],
      },
      select: { id: true },
    });
    const userIds = matchedUsers.map((u) => u.id);

    if (schemeIds.length > 0 || userIds.length > 0) {
      await p.subsidyApplication.deleteMany({
        where: {
          OR: [
            ...(schemeIds.length ? [{ schemeId: { in: schemeIds } }] : []),
            ...(userIds.length ? [{ farmerId: { in: userIds } }] : []),
          ],
        },
      });
    }

    if (productIds.length > 0 || userIds.length > 0) {
      await p.product.deleteMany({
        where: {
          OR: [
            ...(productIds.length ? [{ id: { in: productIds } }] : []),
            ...(userIds.length ? [{ vendorProfile: { userId: { in: userIds } } }] : []),
          ],
        },
      });
    }

    if (userIds.length > 0) {
      await p.vendorProfile.deleteMany({ where: { userId: { in: userIds } } });
      await p.userDocument.deleteMany({ where: { userId: { in: userIds } } });
      await p.verificationToken.deleteMany({ where: { userId: { in: userIds } } });
    }

    await p.officerInvite.deleteMany({
      where: {
        OR: [
          ...(emails.length ? [{ email: { in: emails } }] : []),
          ...(userIds.length ? [{ usedById: { in: userIds } }] : []),
        ],
      },
    });

    if (schemeIds.length > 0) {
      await p.subsidyScheme.deleteMany({ where: { id: { in: schemeIds } } });
    }

    if (categoryNames.length > 0) {
      await p.category.deleteMany({ where: { name: { in: categoryNames } } });
    }

    await p.notification.deleteMany({
      where: {
        OR: [
          { id: { gt: maxNotifIdBefore } },
          ...(userIds.length ? [{ userId: { in: userIds } }] : []),
          ...(emails.length ? [{ destination: { in: emails } }] : []),
          ...(phones.length ? [{ destination: { in: phones } }] : []),
        ],
      },
    });

    if (userIds.length > 0) {
      await p.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await p.rateLimitHit.deleteMany({});
  `);

  cleanOrphanStorageFiles();
  const afterCounts = getTableCounts();
  console.log(
    `[cleanup:${opts.label}] remaining counts:`,
    JSON.stringify(afterCounts),
  );

  const mismatches: string[] = [];
  for (const key of Object.keys(opts.beforeCounts) as Array<keyof FullSuiteCounts>) {
    if (afterCounts[key] !== opts.beforeCounts[key]) {
      mismatches.push(
        `${key}=${afterCounts[key]} (expected ${opts.beforeCounts[key]})`,
      );
    }
  }
  if (mismatches.length > 0) {
    throw new Error(
      `[cleanup:${opts.label}] Table count mismatch: ${mismatches.join(', ')}`,
    );
  }
  return afterCounts;
}
