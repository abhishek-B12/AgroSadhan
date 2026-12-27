import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../..');

function readRootEnvDatabaseUrl(): string | null {
  const envPath = path.join(REPO_ROOT, '.env');
  if (!fs.existsSync(envPath)) return null;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (key !== 'DATABASE_URL') continue;
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    return val;
  }
  return null;
}

export function extractDatabaseName(dbUrl: string): string {
  const parsed = new URL(dbUrl);
  return parsed.pathname.replace(/^\/+/, '');
}

export function assertTestDatabaseName(dbUrl: string | undefined): string {
  if (!dbUrl) {
    throw new Error(
      'Refusing to run test setup/cleanup: DATABASE_URL is missing.',
    );
  }
  const dbName = extractDatabaseName(dbUrl);
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run test setup/cleanup against non-test database "${dbName}". Database name must end with "_test".`,
    );
  }
  return dbName;
}

export function getTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL?.trim()) {
    const explicit = process.env.TEST_DATABASE_URL.trim();
    assertTestDatabaseName(explicit);
    return explicit;
  }

  const envUrl = process.env.DATABASE_URL?.trim();
  if (envUrl && extractDatabaseName(envUrl).endsWith('_test')) {
    return envUrl;
  }

  const baseUrl = envUrl || readRootEnvDatabaseUrl();
  if (!baseUrl) {
    throw new Error(
      'Cannot derive agrosadhan_test URL: DATABASE_URL is not set in environment or root .env.',
    );
  }

  const parsed = new URL(baseUrl);
  parsed.pathname = '/agrosadhan_test';
  const testUrl = parsed.toString();
  assertTestDatabaseName(testUrl);
  return testUrl;
}

export interface SeedNaturalKeys {
  userEmails: string[];
  categorySlugs: string[];
  productTitles: string[];
  schemeTitles: string[];
}

export function readSeedNaturalKeys(): SeedNaturalKeys {
  const seedPath = path.join(REPO_ROOT, 'prisma', 'seed.ts');
  const source = fs.readFileSync(seedPath, 'utf8');

  const userEmails = [
    ...new Set(
      [...source.matchAll(/where:\s*\{\s*email:\s*'([^']+)'\s*\}/g)].map(
        (m) => m[1],
      ),
    ),
  ];

  const categorySlugs = [
    ...new Set(
      [...source.matchAll(/where:\s*\{\s*slug:\s*'([^']+)'\s*\}/g)].map(
        (m) => m[1],
      ),
    ),
  ];

  const productsBlockMatch = source.match(
    /const seedProducts\s*=\s*\[([\s\S]*?)\n  \];/,
  );
  const productTitles = productsBlockMatch
    ? [
        ...new Set(
          [...productsBlockMatch[1].matchAll(/title:\s*'([^']+)'/g)].map(
            (m) => m[1],
          ),
        ),
      ]
    : [];

  const schemeTitles = [
    ...new Set(
      [
        ...source.matchAll(
          /const\s+\w+SchemeTitle\s*=\s*'([^']+)'/g,
        ),
      ].map((m) => m[1]),
    ),
  ];

  if (
    userEmails.length === 0 ||
    categorySlugs.length === 0 ||
    productTitles.length === 0 ||
    schemeTitles.length === 0
  ) {
    throw new Error(
      `Failed to parse natural keys from prisma/seed.ts: ${JSON.stringify({
        userEmails: userEmails.length,
        categorySlugs: categorySlugs.length,
        productTitles: productTitles.length,
        schemeTitles: schemeTitles.length,
      })}`,
    );
  }

  return { userEmails, categorySlugs, productTitles, schemeTitles };
}
