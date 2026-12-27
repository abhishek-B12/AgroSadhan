import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { APIRequestContext, Browser, Page } from '@playwright/test';

const REPO_ROOT = path.resolve(__dirname, '../..');
export const VENDOR_IMAGES_DIR = path.resolve(
  REPO_ROOT,
  'storage/product-images',
);

export const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

export const VALID_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
  'utf8',
);

export async function proxyAdminModeration(
  browser: Browser,
  action: 'flag' | 'unflag',
  productId: number,
  reason?: string,
): Promise<string | undefined> {
  const ctx = await browser.newContext();
  try {
    const loginRes = await ctx.request.post('/api/session', {
      headers: { Origin: 'http://localhost:3001' },
      data: {
        identifier: 'admin@agrosadhan.gov.np',
        password: 'password123',
      },
    });
    if (!loginRes.ok()) {
      throw new Error(`Admin login failed: ${loginRes.status()}`);
    }
    const url =
      action === 'flag'
        ? `/api/proxy/admin/products/${productId}/flag`
        : `/api/proxy/admin/products/${productId}/unflag`;
    const modRes = await ctx.request.patch(url, {
      headers: { Origin: 'http://localhost:3001' },
      ...(action === 'flag' ? { data: { reason } } : {}),
    });
    if (!modRes.ok()) {
      throw new Error(
        `Admin ${action} failed: ${modRes.status()} ${await modRes.text()}`,
      );
    }
    return modRes.headers()['x-agrosadhan-revalidated'];
  } finally {
    await ctx.close();
  }
}

export async function loginUiSession(
  page: Page,
  identifier: string,
  password = 'password123',
) {
  const res = await page.request.post('/api/session', {
    headers: { Origin: 'http://localhost:3001' },
    data: { identifier, password },
  });
  if (!res.ok()) {
    throw new Error(`Login failed for ${identifier}: ${res.status()}`);
  }
}

export async function listStoredImageFiles(): Promise<string[]> {
  const files = await fs.readdir(VENDOR_IMAGES_DIR);
  return files.filter((f) => f !== '.gitkeep');
}

export async function fetchVendorUnreadCount(
  request: APIRequestContext,
): Promise<number> {
  const res = await request.get('/api/proxy/notifications/unread-count');
  if (!res.ok()) {
    throw new Error(`Unread count failed: ${res.status()}`);
  }
  const body = (await res.json()) as { data?: { unreadCount?: number } };
  return body.data?.unreadCount ?? 0;
}

export function cleanupVendorTestArtifacts(opts: {
  createdProductIds: number[];
  tempEmails: string[];
  tempPhones: string[];
  maxNotifIdBefore: number;
  resetSeedVendorProfile?: {
    businessName: string;
    panNumber: string;
    shopAddress: string;
    description: string;
  };
}) {
  const script = `
    require('dotenv/config');
    const fs = require('node:fs');
    const path = require('node:path');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      const docsDir = path.resolve(process.cwd(), 'storage', 'documents');
      const imagesDir = path.resolve(process.cwd(), 'storage', 'product-images');

      const productIds = ${JSON.stringify(opts.createdProductIds)};
      const tempEmails = ${JSON.stringify(opts.tempEmails)};
      const tempPhones = ${JSON.stringify(opts.tempPhones)};
      const maxNotifIdBefore = ${opts.maxNotifIdBefore};
      const resetProfile = ${JSON.stringify(opts.resetSeedVendorProfile ?? null)};

      const destinations = [...new Set([...tempEmails, ...tempPhones])];
      await new Promise((r) => setTimeout(r, 250));

      if (productIds.length > 0) {
        const prods = await p.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, imageUrl: true },
        });
        for (const prod of prods) {
          if (prod.imageUrl) {
            const name = prod.imageUrl.split('/').pop();
            if (name) {
              const imgPath = path.join(imagesDir, path.basename(name));
              if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
            }
          }
        }
        await p.product.deleteMany({ where: { id: { in: productIds } } });
      }

      const seedVendor = await p.user.findUnique({
        where: { email: 'vendor@agrosadhan.com' },
        select: { id: true },
      });
      const tempUsers = tempEmails.length > 0
        ? await p.user.findMany({
            where: { email: { in: tempEmails } },
            select: { id: true, phone: true },
          })
        : [];
      const userIds = [
        ...(seedVendor ? [seedVendor.id] : []),
        ...tempUsers.map((u) => u.id),
      ];
      if (userIds.length > 0) {
        const docs = await p.userDocument.findMany({
          where: { userId: { in: userIds } },
          select: { storedName: true },
        });
        for (const doc of docs) {
          if (doc.storedName) {
            const full = path.join(docsDir, path.basename(doc.storedName));
            if (fs.existsSync(full)) fs.unlinkSync(full);
          }
        }
        await p.userDocument.deleteMany({ where: { userId: { in: userIds } } });
      }

      const tempIds = tempUsers.map((u) => u.id);
      if (tempIds.length > 0) {
        await p.verificationToken.deleteMany({ where: { userId: { in: tempIds } } });
      }

      await p.notification.deleteMany({
        where: {
          OR: [
            { id: { gt: maxNotifIdBefore } },
            ...(tempIds.length > 0 ? [{ userId: { in: tempIds } }] : []),
            ...(destinations.length > 0 ? [{ destination: { in: destinations } }] : []),
          ],
        },
      });

      if (tempIds.length > 0) {
        await p.user.deleteMany({ where: { id: { in: tempIds } } });
      }

      if (resetProfile && seedVendor) {
        await p.vendorProfile.update({
          where: { userId: seedVendor.id },
          data: resetProfile,
        });
      }

      await p.$disconnect();
    })();
  `;
  execFileSync('node', ['-e', script], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });
}
