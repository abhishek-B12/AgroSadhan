import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { APIRequestContext, Page } from '@playwright/test';

const REPO_ROOT = path.resolve(__dirname, '../..');
const FIXTURE_FILE = path.resolve(
  __dirname,
  '../test-results/catalog-fixture.json',
);

export const TINY_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
  'utf8',
);

export const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

export async function loadFixtureJson() {
  const raw = await fs.readFile(FIXTURE_FILE, 'utf8');
  return JSON.parse(raw) as {
    runId: string;
    adminToken: string;
    vendorToken: string;
    discountedProductId: number;
    liveSchemeId: number;
    liveSchemeTitle: string;
    wardSchemeId: number;
    wardSchemeTitle: string;
    bharatpurMunicipalityId: number;
    bharatpurWard2Id: number;
  };
}

export async function loginInBrowser(
  page: Page,
  identifier: string,
  password = 'password123',
) {
  const res = await page.request.post('/api/session', {
    headers: { Origin: 'http://localhost:3001' },
    data: { identifier, password },
  });
  if (!res.ok()) {
    throw new Error(`Session login failed for ${identifier}: ${res.status()}`);
  }
}

export async function reviewApplicationAsOfficer(
  request: APIRequestContext,
  applicationId: number,
  status: 'APPROVED' | 'REJECTED',
  rejectionReason?: string,
) {
  const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
  const loginRes = await request.post(`${apiUrl}/auth/login`, {
    data: { identifier: 'officer@agrosadhan.gov.np', password: 'password123' },
  });
  if (!loginRes.ok()) {
    throw new Error(`Officer API login failed: ${loginRes.status()}`);
  }
  const officerToken = (
    (await loginRes.json()) as { data?: { accessToken?: string } }
  ).data?.accessToken;
  if (!officerToken) {
    throw new Error('Officer token missing');
  }

  const res = await request.patch(
    `${apiUrl}/subsidies/applications/${applicationId}/review`,
    {
      headers: { Authorization: `Bearer ${officerToken}` },
      data: {
        status,
        ...(rejectionReason
          ? { rejectionReason, remarks: rejectionReason }
          : {}),
      },
    },
  );
  if (!res.ok()) {
    throw new Error(
      `Review application ${applicationId} (${status}) failed: ${res.status()} ${await res.text()}`,
    );
  }
}

export function getDbBaselineSnapshot(): { maxNotifId: number } {
  const script = `
    require('dotenv/config');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      const topNotif = await p.notification.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
      console.log(JSON.stringify({ maxNotifId: topNotif?.id ?? 0 }));
      await p.$disconnect();
    })();
  `;
  const out = execFileSync('node', ['-e', script], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).trim();
  return JSON.parse(out) as { maxNotifId: number };
}

export function cleanupFarmerArtifacts(opts: {
  tempEmails?: string[];
  schemeIds?: number[];
  maxNotifIdBefore: number;
  resetSeedFarmer?: boolean;
}) {
  const script = `
    require('dotenv/config');
    const fs = require('node:fs');
    const path = require('node:path');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      const docsDir = path.resolve(process.cwd(), 'storage', 'documents');

      const tempEmails = ${JSON.stringify(opts.tempEmails ?? [])};
      const schemeIds = ${JSON.stringify(opts.schemeIds ?? [])};
      const maxNotifIdBefore = ${opts.maxNotifIdBefore};

      const seedFarmer = await p.user.findUnique({ where: { email: 'farmer@agrosadhan.com' }, select: { id: true } });
      const tempUsers = tempEmails.length > 0
        ? await p.user.findMany({ where: { email: { in: tempEmails } }, select: { id: true, phone: true } })
        : [];
      const userIds = [
        ...(seedFarmer ? [seedFarmer.id] : []),
        ...tempUsers.map((u) => u.id),
      ];

      if (schemeIds.length > 0) {
        await p.subsidyApplication.deleteMany({ where: { schemeId: { in: schemeIds } } });
      }

      if (userIds.length > 0) {
        const docs = await p.userDocument.findMany({
          where: { userId: { in: userIds } },
          select: { id: true, storedName: true },
        });
        for (const doc of docs) {
          if (doc.storedName) {
            const fullPath = path.join(docsDir, path.basename(doc.storedName));
            if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
          }
        }
        await p.userDocument.deleteMany({ where: { userId: { in: userIds } } });
      }

      await p.notification.deleteMany({ where: { id: { gt: maxNotifIdBefore } } });

      if (tempUsers.length > 0) {
        const tempPhones = tempUsers.map((u) => u.phone);
        await p.verificationToken.deleteMany({ where: { userId: { in: tempUsers.map((u) => u.id) } } });
        await p.notification.deleteMany({ where: { destination: { in: tempPhones } } });
        await p.user.deleteMany({ where: { id: { in: tempUsers.map((u) => u.id) } } });
      }

      if (${Boolean(opts.resetSeedFarmer)} && seedFarmer) {
        await p.user.update({
          where: { id: seedFarmer.id },
          data: { name: 'Ram Bahadur Thapa', citizenshipNumber: '27-01-75-01234' },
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
