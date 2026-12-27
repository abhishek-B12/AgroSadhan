import { expect, test } from '@playwright/test';
import {
  cleanupOfficerArtifactsAndAssert,
  clearRateLimits,
  getMaxIdsSnapshot,
  getSixTableCounts,
  type SixTableCounts,
} from './officer-cleanup';
import {
  apiLoginToken,
  createApiScheme,
  createGeoAndCatalogIds,
  registerInvitedOfficer,
} from './officer-fixtures';
import { loginInBrowser } from './farmer-portal-helpers';

const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('AgroSadhan Officer Admin Switch, Access & 375px Layout', () => {
  let beforeCounts: SixTableCounts;
  let maxIdsBefore: { maxNotifId: number; maxSchemeId: number };
  const emails: string[] = [];
  const phones: string[] = [];
  const schemeIds: number[] = [];

  let ktmSchemeTitle = '';
  let unverifiedOfficerEmail = '';

  test.beforeAll(async ({ request }) => {
    clearRateLimits();
    beforeCounts = getSixTableCounts();
    maxIdsBefore = getMaxIdsSnapshot();

    const adminToken = await apiLoginToken(request, 'admin@agrosadhan.gov.np');
    const geo = await createGeoAndCatalogIds(request);

    ktmSchemeTitle = `Kathmandu Admin Seeds ${RUN_ID}`;
    const ktmSchemeId = await createApiScheme(request, adminToken, {
      title: ktmSchemeTitle,
      municipalityId: geo.kathmanduId,
      categoryId: geo.categoryId,
      unitId: geo.unitId,
      totalQuota: 10,
    });
    schemeIds.push(ktmSchemeId);

    unverifiedOfficerEmail = `e2e-unv-off-${RUN_ID}@agrosadhan.gov.np`;
    const unvPhone = `9830${RUN_ID}`;
    emails.push(unverifiedOfficerEmail);
    phones.push(unvPhone);
    await registerInvitedOfficer(request, {
      name: 'Kiran Pokharel',
      email: unverifiedOfficerEmail,
      phone: unvPhone,
      municipalityId: geo.bharatpurId,
      wardId: geo.bharatpurWard2Id,
      verifyPhone: false,
    });
  });

  test.afterAll(() => {
    cleanupOfficerArtifactsAndAssert({
      label: 'officer-access-mobile.spec.ts',
      beforeCounts,
      emails,
      phones,
      schemeIds,
      maxNotifIdBefore: maxIdsBefore.maxNotifId,
      maxSchemeIdBefore: maxIdsBefore.maxSchemeId,
    });
  });

  test('admin switches municipality, unverified officer sees blocking notice, farmer/vendor get forbidden, and notifications hint shows', async ({
    browser,
    page,
  }) => {
    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    await page.goto('/en/officer');
    const munTrigger = page.getByRole('button', { name: /Bharatpur/i });
    await expect(munTrigger).toBeVisible();
    await munTrigger.click();
    await page.getByRole('menuitem', { name: /Kathmandu/i }).first().click();
    await page.waitForURL(/municipalityId=\d+/);
    const ktmValue = new URL(page.url()).searchParams.get('municipalityId');
    await page.goto(`/en/officer/schemes?municipalityId=${ktmValue}`);
    await expect(page.locator('tbody tr', { hasText: ktmSchemeTitle })).toBeVisible();

    const unvCtx = await browser.newContext();
    const unvPage = await unvCtx.newPage();
    await loginInBrowser(unvPage, unverifiedOfficerEmail, 'OfficerPass123');
    for (const route of [
      '/en/officer',
      '/en/officer/claims',
      '/en/officer/verifications',
      '/en/officer/schemes',
      '/en/officer/vouchers',
    ]) {
      await unvPage.goto(route);
      await expect(
        unvPage.getByRole('link', { name: 'Verify Mobile Number' }),
      ).toBeVisible();
    }
    await unvCtx.close();

    for (const roleEmail of ['farmer@agrosadhan.com', 'vendor@agrosadhan.com']) {
      const ctx = await browser.newContext();
      const rolePage = await ctx.newPage();
      await loginInBrowser(rolePage, roleEmail);
      await rolePage.goto('/en/officer');
      await expect(rolePage).toHaveURL(/\/en\/forbidden$/);
      await ctx.close();
    }

    const notifCtx = await browser.newContext();
    const notifPage = await notifCtx.newPage();
    await loginInBrowser(notifPage, 'officer@agrosadhan.gov.np');
    await notifPage.goto('/en/account/notifications');
    await expect(
      notifPage.getByText(
        'New claims appear in your queue. Check the overview daily.',
      ),
    ).toBeVisible();
    await notifCtx.close();
  });

  test('at 375px no officer page scrolls sideways in English or Nepali', async ({
    browser,
  }) => {
    const mobileCtx = await browser.newContext({
      viewport: { width: 375, height: 812 },
    });
    const mPage = await mobileCtx.newPage();
    await loginInBrowser(mPage, 'officer@agrosadhan.gov.np');

    for (const route of [
      '/en/officer',
      '/en/officer/claims',
      '/en/officer/verifications',
      '/en/officer/schemes',
      '/en/officer/schemes/new',
      '/en/officer/vouchers',
      '/ne/officer',
      '/ne/officer/claims',
      '/ne/officer/verifications',
      '/ne/officer/schemes',
      '/ne/officer/schemes/new',
      '/ne/officer/vouchers',
    ]) {
      await mPage.goto(route);
      const overflow = await mPage.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal scroll on ${route} at 375px`).toBe(false);
    }

    await mobileCtx.close();
  });
});
