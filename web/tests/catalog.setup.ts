import fs from 'node:fs/promises';
import path from 'node:path';
import { test as setup } from '@playwright/test';
import { getTableCounts } from './db-cleanup-helpers';
import { createPublicCatalogFixture } from './public-catalog-helpers';

const FIXTURE_FILE = path.resolve(
  __dirname,
  '../test-results/catalog-fixture.json',
);

setup('create public catalog fixture through API', async ({ request }) => {
  const baselineCounts = getTableCounts();
  console.log('[suite:beforeAll counts]', JSON.stringify(baselineCounts));
  const fixture = await createPublicCatalogFixture(request);
  await fs.mkdir(path.dirname(FIXTURE_FILE), { recursive: true });
  await fs.writeFile(
    FIXTURE_FILE,
    JSON.stringify({ ...fixture, baselineCounts }),
    'utf8',
  );
});
