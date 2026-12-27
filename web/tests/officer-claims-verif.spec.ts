import { expect, test } from '@playwright/test';
import { holdConfirmButton } from './hold-helpers';
import {
  cleanupOfficerArtifactsAndAssert,
  clearRateLimits,
  getMaxIdsSnapshot,
  getSixTableCounts,
  type SixTableCounts,
} from './officer-cleanup';
import { apiLoginToken, uploadApiDocument } from './officer-fixtures';
import {
  createClaimsVerifFixture,
  type ClaimsVerifFixture,
} from './officer-suite-setup';
import { loginInBrowser } from './farmer-portal-helpers';

const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('AgroSadhan Officer Overview, Claims & Verifications UI', () => {
  let beforeCounts: SixTableCounts;
  let maxIdsBefore: { maxNotifId: number; maxSchemeId: number };
  let fx!: ClaimsVerifFixture;

  test.beforeAll(async ({ request }) => {
    clearRateLimits();
    beforeCounts = getSixTableCounts();
    maxIdsBefore = getMaxIdsSnapshot();
    fx = await createClaimsVerifFixture(request, RUN_ID);
  });

  test.afterAll(() => {
    cleanupOfficerArtifactsAndAssert({
      label: 'officer-claims-verif.spec.ts',
      beforeCounts,
      emails: fx?.emails ?? [],
      phones: fx?.phones ?? [],
      schemeIds: fx?.schemeIds ?? [],
      maxNotifIdBefore: maxIdsBefore.maxNotifId,
      maxSchemeIdBefore: maxIdsBefore.maxSchemeId,
    });
  });

  test('overview matches API, claims queue scopes Bharatpur, and search/status filters work', async ({
    page,
  }) => {
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
    const officerTok = await apiLoginToken(page.request, 'officer@agrosadhan.gov.np');
    const dashRes = await page.request.get(`${apiUrl}/officer/dashboard`, {
      headers: { Authorization: `Bearer ${officerTok}` },
    });
    const dashData = (await dashRes.json()).data as {
      pendingClaims: number;
      pendingVerifications: number;
    };

    await page.goto('/en/officer');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Municipal Officer Console' }),
    ).toBeVisible();
    await expect(
      page.locator('main').getByText(String(dashData.pendingClaims)).first(),
    ).toBeVisible();
    await expect(
      page.locator('main').getByText(String(dashData.pendingVerifications)).first(),
    ).toBeVisible();

    await page.goto('/en/officer/claims');
    await expect(
      page.getByRole('cell', { name: fx.farmer1Name }),
    ).toBeVisible();
    await expect(page.getByText(fx.ktmClaimFarmerName)).toHaveCount(0);

    await page.getByLabel('Search farmer name').fill(fx.farmer2Name);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(
      page.getByRole('cell', { name: fx.farmer2Name }),
    ).toBeVisible();
    await expect(page.getByRole('cell', { name: fx.farmer1Name })).toHaveCount(0);

    await page.getByRole('button', { name: 'Reset filters' }).click();
    await page.getByRole('tab', { name: 'Rejected' }).click();
    await expect(page.getByText(fx.farmer1Name)).toHaveCount(0);
  });

  test('claim detail proxy docs, approval voucher/notif, rejection quota restore, second review 400, and missing doc block', async ({
    browser,
    page,
  }) => {
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    const claimUrl = `/en/officer/claims/${fx.claim1Id}?schemeId=${fx.bharatpurSchemeId}`;

    const tab2 = await browser.newContext();
    const page2 = await tab2.newPage();
    await loginInBrowser(page2, 'officer@agrosadhan.gov.np');
    await page2.goto(claimUrl);

    await page.goto(claimUrl);
    await expect(page.getByText(fx.farmer1Name)).toBeVisible();
    await expect(
      page.getByText(/Match the citizenship number and name/i),
    ).toBeVisible();

    const viewHref = await page
      .getByRole('link', { name: 'View', exact: true })
      .first()
      .getAttribute('href');
    expect(viewHref).toMatch(/\/api\/proxy\/users\/documents\/\d+\/file/);
    const docRes = await page.request.get(viewHref!);
    expect(docRes.status()).toBe(200);
    expect(docRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(docRes.headers()['content-security-policy']).toBe(
      "default-src 'none'; sandbox",
    );

    await expect(
      page.getByRole('button', { name: 'Approve Claim' }),
    ).toBeDisabled();
    await page.getByLabel('Name matches citizenship scan').check();
    await page.getByLabel('Citizenship number matches record').check();
    await page.getByLabel('Land paper and area match').check();
    await page.getByRole('button', { name: 'Approve Claim' }).click();
    await holdConfirmButton(
      page,
      page.getByRole('button', { name: 'Confirm Approval' }),
    );
    await expect(page.getByText(fx.claim1Voucher)).toBeVisible();

    await page2.getByLabel('Name matches citizenship scan').check();
    await page2.getByLabel('Citizenship number matches record').check();
    await page2.getByLabel('Land paper and area match').check();
    await page2.getByRole('button', { name: 'Approve Claim' }).click();
    await holdConfirmButton(
      page2,
      page2.getByRole('button', { name: 'Confirm Approval' }),
    );
    await expect(page2.getByRole('dialog').locator('[role="alert"]')).toContainText(
      /PENDING|already/i,
    );
    await tab2.close();

    await page.goto(
      `/en/officer/claims/${fx.missingDocClaimId}?schemeId=${fx.bharatpurSchemeId}`,
    );
    await expect(page.getByText('Document Missing')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Approve Claim' }),
    ).toBeDisabled();

    await page.goto(
      `/en/officer/claims/${fx.claim2Id}?schemeId=${fx.bharatpurSchemeId}`,
    );
    await page.getByRole('button', { name: 'Reject Claim' }).click();
    await expect(
      page.getByRole('button', { name: 'Confirm Rejection' }),
    ).toBeDisabled();
    const rejectReason = 'Land plot mismatch during review.';
    await page.locator('#claim-reject-reason').fill(rejectReason);
    await holdConfirmButton(
      page,
      page.getByRole('button', { name: 'Confirm Rejection' }),
    );
    await expect(page.getByText(rejectReason).first()).toBeVisible();

    await page.goto(`/en/officer/schemes`);
    const schemeAfterClaimReject = page.locator('tbody tr, article', {
      hasText: /Officer Claims Scheme/,
    }).first();
    await expect(schemeAfterClaimReject).toContainText('15 / 20');

    const f1Ctx = await browser.newContext();
    const f1Page = await f1Ctx.newPage();
    await loginInBrowser(f1Page, fx.farmer1Email, 'FarmerPass123');
    await f1Page.goto(`/en/farmer/claims/${fx.claim1Id}/voucher`);
    await expect(f1Page.getByText(fx.claim1Voucher)).toBeVisible();
    await f1Page.goto('/en/account/notifications');
    await expect(f1Page.getByText(fx.claim1Voucher)).toBeVisible();
    await f1Ctx.close();

    const f2Ctx = await browser.newContext();
    const f2Page = await f2Ctx.newPage();
    await loginInBrowser(f2Page, fx.farmer2Email, 'FarmerPass123');
    await f2Page.goto('/en/farmer/claims');
    await expect(f2Page.getByText(rejectReason).first()).toBeVisible();
    await f2Ctx.close();
  });

  test('verifications: blocks missing doc approval, enables after upload, and rejects farmer cancelling pending claim', async ({
    page,
    request,
  }) => {
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    await page.goto('/en/officer/verifications');

    await expect(
      page.getByRole('article', { name: fx.pendingKtmFarmerName }),
    ).toHaveCount(0);

    const oneDocCard = page.locator('tbody tr', { hasText: fx.oneDocFarmerName });
    await expect(oneDocCard.getByRole('button', { name: 'Approve' })).toBeDisabled();

    await uploadApiDocument(request, fx.oneDocToken, 'LAND_CERTIFICATE', 'land-added.pdf');
    await page.reload();
    const updatedCard = page.locator('tbody tr', { hasText: fx.oneDocFarmerName });
    await expect(updatedCard.getByRole('button', { name: 'Approve' })).toBeEnabled();
    await updatedCard.getByRole('button', { name: 'Approve' }).click();
    await page.getByRole('button', { name: 'Confirm Approval' }).click();
    await expect(page.locator('tbody tr', { hasText: fx.oneDocFarmerName })).toHaveCount(0);

    const rejectCard = page.locator('tbody tr', {
      hasText: fx.pendingRejectFarmerName,
    });
    await rejectCard.getByRole('button', { name: 'Reject' }).click();
    await page
      .locator('#verification-review-notes')
      .fill('Documents blurry on inspection.');
    await holdConfirmButton(
      page,
      page.getByRole('button', { name: 'Confirm Rejection' }),
    );
    await expect(page.getByText(/Quota restored|Cancelled 1 pending claim/i)).toBeVisible();
    await expect(
      page.locator('tbody tr', { hasText: fx.pendingRejectFarmerName }),
    ).toHaveCount(0);
  });
});
