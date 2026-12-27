import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import fsAsync from 'node:fs/promises';
import path from 'node:path';
import { resetDatabaseToSeededBaseline } from './db-cleanup-helpers';
import { assertTestDatabaseName, getTestDatabaseUrl } from './test-db-url';

function newestMtimeMs(dir: string): number {
  let latest = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      latest = Math.max(latest, newestMtimeMs(full));
    } else if (entry.isFile()) {
      latest = Math.max(latest, fs.statSync(full).mtimeMs);
    }
  }
  return latest;
}

function ensureApiBuildIsFresh(repoRoot: string): void {
  const distEntry = path.join(repoRoot, 'dist', 'src', 'main.js');
  const srcDir = path.join(repoRoot, 'src');
  const needsBuild =
    !fs.existsSync(distEntry) ||
    fs.statSync(distEntry).mtimeMs < newestMtimeMs(srcDir);

  if (!needsBuild) return;

  console.log('[global-setup] dist/src/main.js is missing or older than src/. Running API build...');
  try {
    execFileSync('npm', ['run', 'build'], {
      cwd: repoRoot,
      stdio: 'inherit',
    });
  } catch (err) {
    throw new Error(
      `[global-setup] API build failed while refreshing dist/src/main.js: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

export default async function globalSetup() {
  const repoRoot = path.resolve(__dirname, '../..');
  const testDbUrl = getTestDatabaseUrl();
  const dbName = assertTestDatabaseName(testDbUrl);
  process.env.DATABASE_URL = testDbUrl;

  ensureApiBuildIsFresh(repoRoot);

  const dbEnv = {
    ...process.env,
    DATABASE_URL: testDbUrl,
    NODE_ENV: process.env.NODE_ENV || 'test',
  };

  await fsAsync.rm(path.resolve(__dirname, '../.next/cache'), {
    recursive: true,
    force: true,
  });

  console.log(`[global-setup] Using isolated test database: ${dbName}`);
  execFileSync('npx', ['prisma', 'db', 'push', '--skip-generate'], {
    cwd: repoRoot,
    stdio: 'inherit',
    env: dbEnv,
  });
  execFileSync('npx', ['ts-node', 'prisma/seed.ts'], {
    cwd: repoRoot,
    stdio: 'inherit',
    env: dbEnv,
  });
  execFileSync('npx', ['ts-node', 'scripts/clear-rate-limits.ts'], {
    cwd: repoRoot,
    stdio: 'inherit',
    env: dbEnv,
  });

  const counts = resetDatabaseToSeededBaseline();
  console.log('[global-setup:baseline counts]', JSON.stringify(counts));
}
