import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  createAdminOfficerInvite,
  extractOtpCode,
  selectBharatpurAndWard,
  signInViaUi,
  waitForOutboxEntry,
} from './auth-helpers';
import { cleanupTrackedAuthLeakAndAssert } from './db-cleanup-helpers';

const RUN_ID = `${Date.now()}`.slice(-7);
const OFFICER_PHONE = `986${RUN_ID}`;
const OFFICER_EMAIL = `e2e-officer-${RUN_ID}@agrosadhan.gov.np`;
const OFFICER_PASSWORD = 'FieldPass123';

test.describe('Officer Invite and Login Rate-Limit UI', () => {
  test.beforeAll(() => {
    execFileSync('npx', ['ts-node', 'scripts/clear-rate-limits.ts'], {
      cwd: path.resolve(__dirname, '../..'),
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: process.env.NODE_ENV || 'test' },
    });
  });

  test.afterAll(() => {
    cleanupTrackedAuthLeakAndAssert({
      label: 'ratelimit-auth.spec.ts',
      emails: [OFFICER_EMAIL],
      phones: [OFFICER_PHONE],
      clearRateLimits: true,
    });
  });
  test('officer registration rejects invalid code and succeeds with admin invite', async ({
    page,
  }) => {
    await page.goto('/en/register/officer');
    await page.locator('input[name="name"]').fill('Kiran Adhikari');
    await page.locator('input[name="email"]').fill(OFFICER_EMAIL);
    await page.locator('input[name="phone"]').fill(OFFICER_PHONE);
    await page.locator('input[name="officerPost"]').fill('Agriculture Officer');
    const { municipalityId } = await selectBharatpurAndWard(page);
    await page.locator('input[name="inviteCode"]').fill('MUN-BADINVITE00');
    await page.locator('input[name="password"]').fill(OFFICER_PASSWORD);
    await page.locator('input[name="confirmPassword"]').fill(OFFICER_PASSWORD);
    await page
      .getByRole('button', { name: 'Register Officer Account' })
      .click();
    await expect(
      page.locator('[role="alert"]').getByText('Invalid or expired invite'),
    ).toBeVisible();

    const inviteCode = await createAdminOfficerInvite(
      page.request,
      OFFICER_EMAIL,
      municipalityId,
      'Agriculture Officer',
    );
    await page.locator('input[name="inviteCode"]').fill(inviteCode);
    await page
      .getByRole('button', { name: 'Register Officer Account' })
      .click();

    await expect(page).toHaveURL(/\/en\/verify-phone$/);
    const officerOtp = await waitForOutboxEntry(
      page.request,
      OFFICER_PHONE,
      'otp_phone_verification',
    );
    await page.locator('input[name="token"]').fill(extractOtpCode(officerOtp));
    await page.getByRole('button', { name: 'Verify Phone' }).click();
    await expect(
      page.getByText(
        'Phone verified. Your account awaits municipal document review.',
      ),
    ).toBeVisible();

    await signInViaUi(
      page,
      '/en/login',
      OFFICER_EMAIL,
      OFFICER_PASSWORD,
      'Sign In',
    );
    await expect(page).toHaveURL(/\/en\/officer$/);
  });

  test('wrong password shows generic error and 11th failed login shows countdown with disabled submit', async ({
    page,
  }) => {
    const targetEmail = `ratelimit-ui-${RUN_ID}@example.com`;
    await page.goto('/en/login');
    await page.locator('input[name="identifier"]').fill(targetEmail);
    await page.locator('input[name="password"]').fill('WrongPass123');

    const submitButton = page.locator('button[type="submit"]');
    for (let attempt = 1; attempt <= 10; attempt++) {
      const responsePromise = page.waitForResponse(
        (res) =>
          res.url().includes('/api/session') &&
          res.request().method() === 'POST',
      );
      await submitButton.click();
      expect((await responsePromise).status()).toBe(401);
      await expect(
        page
          .locator('[role="alert"]')
          .getByText('Check your details and try again.'),
      ).toBeVisible();
    }

    const blockedPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/session') && res.request().method() === 'POST',
    );
    await submitButton.click();
    expect((await blockedPromise).status()).toBe(429);

    await expect(
      page
        .locator('[role="alert"]')
        .getByText(/Too many attempts\. Wait \d+s before trying again\./),
    ).toBeVisible();
    await expect(submitButton).toBeDisabled();
  });
});
