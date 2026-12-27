import { assertTestDatabaseName, readSeedNaturalKeys } from './test-db-url';
import { cleanOrphanStorageFiles, runPrismaScript } from './db-storage-cleanup';

export { cleanOrphanStorageFiles };

export interface SeededRowCounts {
  users: number;
  claims: number;
  notifications: number;
  userDocuments: number;
  officerInvites: number;
}

export interface FullSuiteCounts {
  users: number;
  products: number;
  schemes: number;
  applications: number;
  notifications: number;
  user_documents: number;
  categories: number;
  officer_invites: number;
}

export const EXPECTED_SEEDED_COUNTS: SeededRowCounts = {
  users: 5,
  claims: 0,
  notifications: 0,
  userDocuments: 0,
  officerInvites: 0,
};

export function getTableCounts(): FullSuiteCounts {
  const raw = runPrismaScript(`
    const [
      users,
      products,
      schemes,
      applications,
      notifications,
      user_documents,
      categories,
      officer_invites,
    ] = await Promise.all([
      p.user.count(),
      p.product.count(),
      p.subsidyScheme.count(),
      p.subsidyApplication.count(),
      p.notification.count(),
      p.userDocument.count(),
      p.category.count(),
      p.officerInvite.count(),
    ]);
    console.log(JSON.stringify({
      users,
      products,
      schemes,
      applications,
      notifications,
      user_documents,
      categories,
      officer_invites,
    }));
  `);
  return JSON.parse(raw) as FullSuiteCounts;
}

/**
 * Deletes every user, claim, token, document, invite, and notification created
 * during a spec run, prints remaining row counts, and throws if counts differ
 * from the seeded baseline.
 */
export function cleanupTrackedAuthLeakAndAssert(opts: {
  label: string;
  emails: string[];
  phones: string[];
  clearRateLimits?: boolean;
}): SeededRowCounts {
  const raw = runPrismaScript(`
    const emails = ${JSON.stringify(opts.emails)};
    const phones = ${JSON.stringify(opts.phones)};
    const clearRateLimits = ${Boolean(opts.clearRateLimits)};
    const docsDir = path.resolve(process.cwd(), 'storage', 'documents');

    const destinations = [...new Set([...emails, ...phones])];
    for (let i = 0; i < 10; i++) {
      const pending = await p.notification.count({
        where: { destination: { in: destinations }, status: 'PENDING' },
      });
      if (pending === 0) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    await new Promise((r) => setTimeout(r, 200));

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
    const allDestinations = [
      ...new Set([...destinations, ...userIds.map((id) => String(id))]),
    ];

    if (userIds.length > 0) {
      await p.subsidyApplication.deleteMany({
        where: { farmerId: { in: userIds } },
      });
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
          ...(userIds.length ? [{ userId: { in: userIds } }] : []),
          ...(allDestinations.length ? [{ destination: { in: allDestinations } }] : []),
        ],
      },
    });

    if (userIds.length > 0) {
      await p.user.deleteMany({ where: { id: { in: userIds } } });
    }

    if (clearRateLimits) {
      await p.rateLimitHit.deleteMany({});
    }

    const [users, claims, notifications, userDocuments, officerInvites] =
      await Promise.all([
        p.user.count(),
        p.subsidyApplication.count(),
        p.notification.count(),
        p.userDocument.count(),
        p.officerInvite.count(),
      ]);

    console.log(JSON.stringify({ users, claims, notifications, userDocuments, officerInvites }));
  `);

  const counts = JSON.parse(raw) as SeededRowCounts;
  console.log(`[cleanup:${opts.label}] remaining counts:`, JSON.stringify(counts));

  const mismatches: string[] = [];
  for (const key of Object.keys(EXPECTED_SEEDED_COUNTS) as Array<keyof SeededRowCounts>) {
    if (counts[key] !== EXPECTED_SEEDED_COUNTS[key]) {
      mismatches.push(`${key}=${counts[key]} (expected ${EXPECTED_SEEDED_COUNTS[key]})`);
    }
  }
  if (mismatches.length > 0) {
    throw new Error(
      `[cleanup:${opts.label}] Database differs from seeded baseline: ${mismatches.join(', ')}`,
    );
  }
  return counts;
}

/**
 * Restores all 8 core tables to the exact seeded baseline by removing only
 * rows whose natural keys are not listed in prisma/seed.ts, then cleans
 * orphan storage files. Refuses to run unless DATABASE_URL ends with _test.
 */
export function resetDatabaseToSeededBaseline(): FullSuiteCounts {
  assertTestDatabaseName(process.env.DATABASE_URL);
  const { userEmails, categorySlugs, productTitles, schemeTitles } =
    readSeedNaturalKeys();

  const raw = runPrismaScript(`
    const seededEmails = ${JSON.stringify(userEmails)};
    const seededSchemes = ${JSON.stringify(schemeTitles)};
    const seededProducts = ${JSON.stringify(productTitles)};
    const seededCategorySlugs = ${JSON.stringify(categorySlugs)};

    const strayUsers = await p.user.findMany({
      where: { email: { notIn: seededEmails } },
      select: { id: true },
    });
    const strayUserIds = strayUsers.map((u) => u.id);

    await p.subsidyApplication.deleteMany({});
    await p.notification.deleteMany({});
    await p.userDocument.deleteMany({});
    await p.officerInvite.deleteMany({});
    await p.verificationToken.deleteMany({});
    await p.rateLimitHit.deleteMany({});
    await p.subsidyScheme.deleteMany({ where: { title: { notIn: seededSchemes } } });
    await p.product.deleteMany({ where: { title: { notIn: seededProducts } } });
    await p.category.deleteMany({ where: { slug: { notIn: seededCategorySlugs } } });
    if (strayUserIds.length > 0) {
      await p.user.deleteMany({ where: { id: { in: strayUserIds } } });
    }

    const [
      users,
      products,
      schemes,
      applications,
      notifications,
      user_documents,
      categories,
      officer_invites,
    ] = await Promise.all([
      p.user.count(),
      p.product.count(),
      p.subsidyScheme.count(),
      p.subsidyApplication.count(),
      p.notification.count(),
      p.userDocument.count(),
      p.category.count(),
      p.officerInvite.count(),
    ]);
    console.log(JSON.stringify({
      users,
      products,
      schemes,
      applications,
      notifications,
      user_documents,
      categories,
      officer_invites,
    }));
  `);
  cleanOrphanStorageFiles();
  return JSON.parse(raw) as FullSuiteCounts;
}
