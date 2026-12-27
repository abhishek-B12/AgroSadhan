import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test as teardown } from '@playwright/test';
import {
  cleanOrphanStorageFiles,
  getTableCounts,
  type FullSuiteCounts,
} from './db-cleanup-helpers';
import {
  teardownPublicCatalogFixture,
  type PublicCatalogFixture,
} from './public-catalog-helpers';

const FIXTURE_FILE = path.resolve(
  __dirname,
  '../test-results/catalog-fixture.json',
);

type StoredSetupFixture = PublicCatalogFixture & {
  baselineCounts?: FullSuiteCounts;
};

teardown('remove public catalog fixture rows', async ({ request }) => {
  let baselineCounts: FullSuiteCounts | undefined;

  try {
    const raw = await fs.readFile(FIXTURE_FILE, 'utf8');
    const fixture = JSON.parse(raw) as StoredSetupFixture;
    baselineCounts = fixture.baselineCounts;
    await teardownPublicCatalogFixture(request, fixture);
    await fs.rm(FIXTURE_FILE, { force: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }

  cleanOrphanStorageFiles();

  const finalCounts = getTableCounts();
  console.log('[suite:afterAll counts]', JSON.stringify(finalCounts));

  if (baselineCounts) {
    expect(finalCounts).toEqual(baselineCounts);
  } else {
    expect(finalCounts.applications).toBe(0);
    expect(finalCounts.user_documents).toBe(0);
    expect(finalCounts.notifications).toBe(0);
    expect(finalCounts.officer_invites).toBe(0);
    expect(finalCounts.users).toBe(5);
    expect(finalCounts.products).toBe(4);
  }
});
