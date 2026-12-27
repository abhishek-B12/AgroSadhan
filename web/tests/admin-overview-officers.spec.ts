import { expect, test } from '@playwright/test';
import {
  cleanupAdminArtifactsAndAssert,
  getAdminBaselineCounts,
  getMaxNotificationId,
} from './admin-fixtures';
import type { FullSuiteCounts } from './db-cleanup-helpers';
import { loginInBrowser } from './farmer-portal-helpers';
import { clearRateLimits } from './officer-cleanup';
import { apiLoginToken, createGeoAndCatalogIds } from './officer-fixtures';

const RUN_ID = `${Date.now()}`.slice(-6);
const API_URL = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';

test.describe('AgroSadhan Admin Overview & Officers Flows', () => {
  let beforeCounts: FullSuiteCounts;
  let maxNotifIdBefore = 0;
  const emails: string[] = [];
  const phones: string[] = [];

  test.beforeAll(() => {
    clearRateLimits();
    beforeCounts = getAdminBaselineCounts();
    maxNotifIdBefore = getMaxNotificationId();
  });

  test.afterAll(() => {
    cleanupAdminArtifactsAndAssert({
      label: 'admin-overview-officers.spec.ts',
      beforeCounts,
      emails,
      phones,
      maxNotifIdBefore,
    });
  });

  test('overview KPI cards match API totals and admin opens Kathmandu officer console', async ({
    page,
  }) => {
    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    const adminToken = await apiLoginToken(page.request, 'admin@agrosadhan.gov.np');
    const geo = await createGeoAndCatalogIds(page.request);

    const [officersRes, schemesRes, flaggedRes] = await Promise.all([
      page.request.get(`${API_URL}/admin/officers`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      page.request.get(`${API_URL}/subsidies/schemes?status=ACTIVE`),
      page.request.get(`${API_URL}/admin/products?status=flagged&limit=1`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
    ]);

    const officersCount = ((await officersRes.json()).data as unknown[]).length;
    const activeSchemes = ((await schemesRes.json()).data as unknown[]).length;
    const flaggedTotal = (await flaggedRes.json()).data.pagination.total as number;

    await page.goto('/en/admin');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Central Administration' }),
    ).toBeVisible();
    await expect(page.locator('main')).toContainText(String(officersCount));
    await expect(page.locator('main')).toContainText(String(activeSchemes));
    await expect(page.locator('main')).toContainText(String(flaggedTotal));

    await page.getByRole('link', { name: 'Officer Console' }).first().click();
    await page.waitForURL(/\/en\/officer/);
    await page.getByRole('button', { name: /Bharatpur/i }).click();
    await page.getByRole('menuitem', { name: /Kathmandu/i }).first().click();
    await page.waitForURL(new RegExp(`municipalityId=${geo.kathmanduId}`));
    await expect(page.getByRole('button', { name: /Kathmandu/i })).toBeVisible();
  });

  test('officer invite issues one-time code, reloads cleanly, registers officer, and expires unused invite', async ({
    page,
  }) => {
    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    const geo = await createGeoAndCatalogIds(page.request);
    const officerEmail = `e2e-adm-off-${RUN_ID}@example.com`;
    const officerPhone = `9831${RUN_ID}`;
    const unusedEmail = `e2e-adm-exp-${RUN_ID}@example.com`;
    emails.push(officerEmail, unusedEmail);
    phones.push(officerPhone);

    await page.goto('/en/admin/officers');
    await page.getByLabel('Officer Email').fill(officerEmail);
    await page
      .getByLabel('Municipality')
      .selectOption(String(geo.kathmanduId));
    await page
      .getByLabel('Officer Post / Designation')
      .fill('Municipal Seed Inspector');
    await page.getByRole('button', { name: 'Issue Officer Invite' }).click();

    const codeEl = page.getByTestId('one-time-invite-code');
    await expect(codeEl).toBeVisible();
    const inviteCode = (await codeEl.innerText()).trim();
    expect(inviteCode).toMatch(/^MUN-/);
    await expect(
      page.getByText('The code is also sent by email. It cannot be shown again.'),
    ).toBeVisible();

    const storageDump = await page.evaluate(() => ({
      ls: JSON.stringify(localStorage),
      ss: JSON.stringify(sessionStorage),
    }));
    expect(storageDump.ls).not.toContain(inviteCode);
    expect(storageDump.ss).not.toContain(inviteCode);

    const outboxRes = await page.request.get(
      `/api/proxy/demo/outbox?email=${encodeURIComponent(officerEmail)}`,
    );
    expect(outboxRes.status()).toBe(200);
    expect(JSON.stringify(await outboxRes.json())).toContain(inviteCode);

    await page.reload();
    await expect(page.getByTestId('one-time-invite-code')).toHaveCount(0);
    await expect(page.locator('main table').getByText(officerEmail)).toBeVisible();

    const usedInvitePage = await page.context().newPage();
    await usedInvitePage.goto('/en/register/officer');
    await usedInvitePage.getByLabel('Full Name').fill('Suman Khadka');
    await usedInvitePage.getByLabel('Email Address').fill(officerEmail);
    await usedInvitePage
      .getByLabel('Mobile Number (10 digits)')
      .fill(officerPhone);
    await usedInvitePage
      .getByLabel('Official Designation / Post')
      .fill('Municipal Seed Inspector');
    await usedInvitePage
      .getByLabel('Municipality / Rural Municipality')
      .selectOption(String(geo.kathmanduId));
    const ktmWardSelect = usedInvitePage.getByLabel('Ward Number');
    await expect(
      ktmWardSelect.locator(`option[value="${geo.kathmanduWard1Id}"]`),
    ).toBeAttached();
    await ktmWardSelect.selectOption(String(geo.kathmanduWard1Id));
    await usedInvitePage.getByLabel('Officer Invite Code').fill(inviteCode);
    await usedInvitePage
      .locator('input[name="password"]')
      .fill('OfficerPass123');
    await usedInvitePage
      .locator('input[name="confirmPassword"]')
      .fill('OfficerPass123');
    await usedInvitePage
      .getByRole('button', { name: 'Register Officer Account' })
      .click();
    await usedInvitePage.waitForURL(/\/en\/verify-phone/);
    await usedInvitePage.close();

    await page.reload();
    await expect(page.locator('main table').getByText('Suman Khadka')).toBeVisible();
    await expect(
      page.locator('main table').getByText('Status unavailable in API').first(),
    ).toBeVisible();

    await page.getByLabel('Officer Email').fill(unusedEmail);
    await page
      .getByLabel('Municipality')
      .selectOption(String(geo.bharatpurId));
    await page
      .getByLabel('Officer Post / Designation')
      .fill('Ward Agronomy Assistant');
    await page.getByRole('button', { name: 'Issue Officer Invite' }).click();
    await expect(page.getByTestId('one-time-invite-code')).toBeVisible();

    await page.reload();
    const openRow = page.locator('tbody tr[data-invite-id]', { hasText: unusedEmail });
    await openRow.getByRole('button', { name: 'Expire Invite' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Expire Invite Now' })
      .click();
    await expect(openRow).toContainText('Expired');
  });
});
