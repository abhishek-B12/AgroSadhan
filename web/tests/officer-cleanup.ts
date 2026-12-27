import { execFileSync } from 'node:child_process';
import path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../..');

export interface SixTableCounts {
  users: number;
  products: number;
  schemes: number;
  applications: number;
  notifications: number;
  user_documents: number;
}

function runNodePrisma(scriptBody: string): string {
  const script = `
    require('dotenv/config');
    const fs = require('node:fs');
    const path = require('node:path');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      try {
        ${scriptBody}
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

export function getSixTableCounts(): SixTableCounts {
  const raw = runNodePrisma(`
    const [users, products, schemes, applications, notifications, user_documents] =
      await Promise.all([
        p.user.count(),
        p.product.count(),
        p.subsidyScheme.count(),
        p.subsidyApplication.count(),
        p.notification.count(),
        p.userDocument.count(),
      ]);
    console.log(JSON.stringify({ users, products, schemes, applications, notifications, user_documents }));
  `);
  return JSON.parse(raw) as SixTableCounts;
}

export function getMaxIdsSnapshot(): { maxNotifId: number; maxSchemeId: number } {
  const raw = runNodePrisma(`
    const [topNotif, topScheme] = await Promise.all([
      p.notification.findFirst({ orderBy: { id: 'desc' }, select: { id: true } }),
      p.subsidyScheme.findFirst({ orderBy: { id: 'desc' }, select: { id: true } }),
    ]);
    console.log(JSON.stringify({
      maxNotifId: topNotif?.id ?? 0,
      maxSchemeId: topScheme?.id ?? 0,
    }));
  `);
  return JSON.parse(raw) as { maxNotifId: number; maxSchemeId: number };
}

export function clearClaimLandDocForTest(claimId: number): void {
  runNodePrisma(`
    await p.subsidyApplication.update({
      where: { id: ${claimId} },
      data: { landCertificateDocId: null },
    });
  `);
}

export function setFarmerPendingForRejectionTest(farmerId: number): void {
  runNodePrisma(`
    await p.user.update({
      where: { id: ${farmerId} },
      data: { verificationStatus: 'PENDING_VERIFICATION', verifiedAt: null },
    });
  `);
}

export function clearRateLimits(): void {
  runNodePrisma(`await p.rateLimitHit.deleteMany({});`);
}

export function cleanupOfficerArtifactsAndAssert(opts: {
  label: string;
  beforeCounts: SixTableCounts;
  emails: string[];
  phones: string[];
  schemeIds: number[];
  maxNotifIdBefore: number;
  maxSchemeIdBefore: number;
}): SixTableCounts {
  const raw = runNodePrisma(`
    const emails = ${JSON.stringify(opts.emails)};
    const phones = ${JSON.stringify(opts.phones)};
    const explicitSchemeIds = ${JSON.stringify(opts.schemeIds)};
    const maxNotifIdBefore = ${opts.maxNotifIdBefore};
    const maxSchemeIdBefore = ${opts.maxSchemeIdBefore};
    const docsDir = path.resolve(process.cwd(), 'storage', 'documents');

    const matchedUsers = await p.user.findMany({
      where: {
        OR: [
          ...(emails.length ? [{ email: { in: emails } }] : []),
          ...(phones.length ? [{ phone: { in: phones } }] : []),
        ],
      },
      select: { id: true, phone: true, email: true },
    });
    const userIds = matchedUsers.map((u) => u.id);
    const destinations = [...new Set([
      ...emails,
      ...phones,
      ...matchedUsers.flatMap((u) => [u.email, u.phone, String(u.id)]),
    ])];

    for (let i = 0; i < 10; i++) {
      const pending = await p.notification.count({
        where: {
          status: 'PENDING',
          OR: [
            ...(destinations.length ? [{ destination: { in: destinations } }] : []),
            ...(userIds.length ? [{ userId: { in: userIds } }] : []),
          ],
        },
      });
      if (pending === 0) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    await new Promise((r) => setTimeout(r, 250));

    const extraSchemes = await p.subsidyScheme.findMany({
      where: { id: { gt: maxSchemeIdBefore } },
      select: { id: true },
    });
    const allSchemeIds = [...new Set([
      ...explicitSchemeIds,
      ...extraSchemes.map((s) => s.id),
    ])];

    if (userIds.length > 0 || allSchemeIds.length > 0) {
      await p.subsidyApplication.deleteMany({
        where: {
          OR: [
            ...(userIds.length ? [{ farmerId: { in: userIds } }] : []),
            ...(allSchemeIds.length ? [{ schemeId: { in: allSchemeIds } }] : []),
          ],
        },
      });
    }

    if (allSchemeIds.length > 0) {
      await p.subsidyScheme.deleteMany({
        where: { id: { in: allSchemeIds } },
      });
    }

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

    await p.notification.deleteMany({
      where: {
        OR: [
          { id: { gt: maxNotifIdBefore } },
          ...(userIds.length ? [{ userId: { in: userIds } }] : []),
          ...(destinations.length ? [{ destination: { in: destinations } }] : []),
        ],
      },
    });

    if (userIds.length > 0) {
      await p.user.deleteMany({ where: { id: { in: userIds } } });
    }

    await p.rateLimitHit.deleteMany({});

    const [users, products, schemes, applications, notifications, user_documents] =
      await Promise.all([
        p.user.count(),
        p.product.count(),
        p.subsidyScheme.count(),
        p.subsidyApplication.count(),
        p.notification.count(),
        p.userDocument.count(),
      ]);

    console.log(JSON.stringify({ users, products, schemes, applications, notifications, user_documents }));
  `);

  const afterCounts = JSON.parse(raw) as SixTableCounts;
  console.log(
    `[cleanup:${opts.label}] BEFORE=${JSON.stringify(opts.beforeCounts)} AFTER=${JSON.stringify(afterCounts)}`,
  );

  for (const key of Object.keys(opts.beforeCounts) as Array<keyof SixTableCounts>) {
    if (afterCounts[key] !== opts.beforeCounts[key]) {
      throw new Error(
        `[cleanup:${opts.label}] Count mismatch for ${key}: before=${opts.beforeCounts[key]} after=${afterCounts[key]}`,
      );
    }
  }
  return afterCounts;
}
