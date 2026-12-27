import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { resetDatabaseToSeededBaseline } from './db-cleanup-helpers';

const REPO_ROOT = path.resolve(__dirname, '../..');

test.describe('D2c Cleanup Safety Net', () => {
  test('global cleanup removes orphan user down to exact seeded baseline', () => {
    const email = `orphan-d2c-${Date.now()}@example.com`;
    const phone = `987${String(Date.now()).slice(-7)}`;
    const insertScript = `
      require('dotenv/config');
      const { PrismaClient } = require('@prisma/client');
      (async () => {
        const p = new PrismaClient();
        await p.user.create({
          data: {
            name: 'Orphan Probe User',
            email: ${JSON.stringify(email)},
            phone: ${JSON.stringify(phone)},
            password: 'hashed_dummy_value',
            role: 'FARMER',
          },
        });
        await p.$disconnect();
      })();
    `;
    execFileSync('node', ['-e', insertScript], {
      cwd: REPO_ROOT,
      stdio: 'inherit',
      env: { ...process.env, DOTENV_CONFIG_QUIET: 'true' },
    });

    const after = resetDatabaseToSeededBaseline();
    expect(after).toEqual({
      users: 5,
      products: 4,
      schemes: 2,
      applications: 0,
      notifications: 0,
      user_documents: 0,
      categories: 4,
      officer_invites: 0,
    });

    const checkGone = execFileSync(
      'node',
      [
        '-e',
        `require('dotenv/config'); const { PrismaClient } = require('@prisma/client'); (async () => { const p = new PrismaClient(); const u = await p.user.findUnique({ where: { email: ${JSON.stringify(email)} } }); console.log(u ? 'EXISTS' : 'GONE'); await p.$disconnect(); })();`,
      ],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        env: { ...process.env, DOTENV_CONFIG_QUIET: 'true' },
      },
    ).trim();
    expect(checkGone).toBe('GONE');
  });

  test('seeded category survives global cleanup', () => {
    const after = resetDatabaseToSeededBaseline();
    expect(after.categories).toBe(4);

    const checkCat = execFileSync(
      'node',
      [
        '-e',
        `require('dotenv/config'); const { PrismaClient } = require('@prisma/client'); (async () => { const p = new PrismaClient(); const c = await p.category.findUnique({ where: { slug: 'seeds' } }); console.log(c ? c.slug : 'MISSING'); await p.$disconnect(); })();`,
      ],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        env: { ...process.env, DOTENV_CONFIG_QUIET: 'true' },
      },
    ).trim();
    expect(checkCat).toBe('seeds');
  });
});
