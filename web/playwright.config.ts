import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { getTestDatabaseUrl } from './tests/test-db-url';

process.env.NO_PROXY = process.env.NO_PROXY || 'localhost,127.0.0.1';
process.env.no_proxy = process.env.no_proxy || 'localhost,127.0.0.1';

const REPO_ROOT = path.resolve(__dirname, '..');
const TEST_DATABASE_URL = getTestDatabaseUrl();
process.env.DATABASE_URL = TEST_DATABASE_URL;

export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/global-setup.ts',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
    launchOptions: {
      args: ['--no-proxy-server'],
    },
  },
  projects: [
    {
      name: 'catalog-setup',
      testMatch: /catalog\.setup\.ts/,
      teardown: 'catalog-teardown',
    },
    {
      name: 'catalog-teardown',
      testMatch: /catalog\.teardown\.ts/,
    },
    {
      name: 'chromium',
      dependencies: ['catalog-setup'],
      testIgnore: [/catalog\.setup\.ts/, /catalog\.teardown\.ts/],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node dist/src/main.js',
      cwd: REPO_ROOT,
      url: 'http://localhost:3000/api/v1/categories',
      reuseExistingServer: false,
      timeout: 60 * 1000,
      env: {
        ...process.env,
        DATABASE_URL: TEST_DATABASE_URL,
        DEMO_MODE: '1',
        SMS_DRIVER: 'log',
        EMAIL_DRIVER: 'log',
        TRUST_PROXY: '1',
      },
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:3001/en/login',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      env: {
        ...process.env,
        DATABASE_URL: TEST_DATABASE_URL,
        NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE ?? '1',
      },
    },
  ],
});
