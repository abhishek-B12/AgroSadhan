import { expect, test } from '@playwright/test';
import {
  cleanupFarmerArtifacts,
  getDbBaselineSnapshot,
  loadFixtureJson,
  loginInBrowser,
  reviewApplicationAsOfficer,
  TINY_PDF,
  TINY_PNG,
} from './farmer-portal-helpers';

test.describe('Farmer Apply, Claims, Voucher Print, Notifications, and Guard Checks', () => {
  let maxNotifIdBefore = 0;
  let fixture: Awaited<ReturnType<typeof loadFixtureJson>>;

  test.beforeAll(async () => {
    maxNotifIdBefore = getDbBaselineSnapshot().maxNotifId;
    fixture = await loadFixtureJson();
  });

  test.afterAll(() => {
    cleanupFarmerArtifacts({
      schemeIds: [fixture.wardSchemeId, fixture.liveSchemeId],
      maxNotifIdBefore,
    });
  });

  test('full claim lifecycle: apply, limit enforcement, approve & reject notifications, printable voucher, and 375px layout', async ({
    page,
    request,
    browser,
  }) => {
    await loginInBrowser(page, 'farmer@agrosadhan.com');

    // Ensure verified farmer has required CITIZENSHIP and LAND_CERTIFICATE scans uploaded
    await page.goto('/en/farmer/documents');
    const typeSelect = page.getByLabel(/Document Type/);
    const fileInput = page.locator('input[type="file"]');

    await typeSelect.selectOption('CITIZENSHIP');
    await fileInput.setInputFiles({
      name: 'apply-citizen.pdf',
      mimeType: 'application/pdf',
      buffer: TINY_PDF,
    });
    await page.getByRole('button', { name: 'Upload Document' }).click();
    await expect(page.getByText('apply-citizen.pdf')).toBeVisible();

    await typeSelect.selectOption('LAND_CERTIFICATE');
    await fileInput.setInputFiles({
      name: 'apply-lalpurja.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    await page.getByRole('button', { name: 'Upload Document' }).click();
    await expect(page.getByText('apply-lalpurja.png')).toBeVisible();

    // 1. Open apply flow for Ward 2 scheme (perFarmerLimit = 2, quota = 12)
    await page.goto(`/en/farmer/apply/${fixture.wardSchemeId}`, {
      waitUntil: 'networkidle',
    });
    await expect(page.getByText('Eligible', { exact: true })).toBeVisible();
    await expect(page.getByText('Rs. 1,080.00')).toBeVisible();

    const submitClaimUnit = async (landArea: string) => {
      await page.locator('#apply-units').fill('1');
      await page.locator('#apply-land-area').fill(landArea);
      const reviewBtn = page.getByRole('button', {
        name: 'Review & Submit Claim',
      });
      await expect(reviewBtn).toBeEnabled();
      await reviewBtn.click();
      await page.getByRole('button', { name: 'Confirm & Submit' }).click();
      await expect(page).toHaveURL(/\/en\/farmer\/claims$/);
    };

    // Submit Claim A (1 unit -> quota becomes 11 of 12)
    await submitClaimUnit('6 Kattha, Ward 2');
    await expect(page.getByText(fixture.wardSchemeTitle).first()).toBeVisible();

    await page.goto(`/en/subsidies/${fixture.wardSchemeId}`);
    await expect(page.getByText('11 of 12 bag remaining')).toBeVisible();

    // Submit Claim B (2nd unit hits perFarmerLimit = 2 -> reloads apply showing allowance reason)
    await page.goto(`/en/farmer/apply/${fixture.wardSchemeId}`, {
      waitUntil: 'networkidle',
    });
    await submitClaimUnit('4 Kattha, Ward 2');

    await page.goto(`/en/farmer/apply/${fixture.wardSchemeId}`);
    await expect(
      page.getByText(
        'You have already applied for 2 of the maximum 2 units permitted per farmer.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Review & Submit Claim' }),
    ).toHaveCount(0);

    // 2. Officer approves Claim A and rejects Claim B via API
    const beforeBellRes = await page.request.get(
      '/api/proxy/notifications/unread-count',
    );
    const beforeUnread =
      ((await beforeBellRes.json()) as { data?: { unreadCount?: number } }).data
        ?.unreadCount ?? 0;

    const myClaimsRes = await page.request.get(
      '/api/proxy/subsidies/applications/my',
    );
    const claimsList =
      (
        (await myClaimsRes.json()) as {
          data?: Array<{ id: number; schemeId: number; landArea: string }>;
        }
      ).data ?? [];
    const claimA = claimsList.find((c) => c.landArea === '6 Kattha, Ward 2');
    const claimB = claimsList.find((c) => c.landArea === '4 Kattha, Ward 2');
    if (!claimA || !claimB) {
      throw new Error('Missing submitted test claims');
    }

    await reviewApplicationAsOfficer(request, claimA.id, 'APPROVED');
    await reviewApplicationAsOfficer(
      request,
      claimB.id,
      'REJECTED',
      'Missing ward endorsement signature',
    );

    // 3. Claims page shows View voucher for approved claim and rejection reason for rejected claim
    await page.goto('/en/farmer/claims');
    await expect(
      page.getByText('Missing ward endorsement signature').first(),
    ).toBeVisible();
    await page.getByRole('link', { name: 'View voucher' }).first().click();

    await expect(page).toHaveURL(
      new RegExp(`/en/farmer/claims/${claimA.id}/voucher$`),
    );
    await expect(page.getByText(/AG-SUB-\d{4}-\d{5}/)).toBeVisible();
    await expect(page.getByText('Rs. 3,600.00')).toBeVisible();
    await expect(page.getByText('Rs. 1,080.00').first()).toBeVisible();

    // Emulate print media: app chrome hides cleanly while voucher header and instructions remain visible
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('header[data-print-hide]').first()).toBeHidden();
    await expect(page.locator('footer[data-print-hide]').first()).toBeHidden();
    await expect(page.locator('article header')).toBeVisible();
    await expect(page.locator('article footer')).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Farmer workspace navigation' }),
    ).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Print Voucher' }),
    ).toBeHidden();
    await page.emulateMedia({ media: 'screen' });

    // Non-approved claim voucher route shows clear unavailable message + back link
    await page.goto(`/en/farmer/claims/${claimB.id}/voucher`);
    await expect(page.getByText('Voucher Unavailable')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Back to claims' }),
    ).toBeVisible();

    // 4. Notifications page in en and ne; mark read drops unread count
    await page.goto('/en/account/notifications');
    const unreadBeforeRes = await page.request.get(
      '/api/proxy/notifications/unread-count',
    );
    const unreadBefore = (await unreadBeforeRes.json()) as {
      data?: { unreadCount?: number };
    };
    expect(unreadBefore.data?.unreadCount).toBe(beforeUnread + 2);
    await expect(
      page.getByText(/was approved\. Voucher code: AG-SUB-/i).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/Missing ward endorsement signature/).first(),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Mark read' }).first().click();
    await expect(async () => {
      const unreadAfterRes = await page.request.get(
        '/api/proxy/notifications/unread-count',
      );
      const unreadAfter = (await unreadAfterRes.json()) as {
        data?: { unreadCount?: number };
      };
      expect(unreadAfter.data?.unreadCount).toBe(beforeUnread + 1);
    }).toPass();

    await page.goto('/ne/account/notifications');
    await expect(
      page.getByText(/अनुदान दाबी स्वीकृत भएको छ/).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/Missing ward endorsement signature/).first(),
    ).toBeVisible();

    // 5. 375px horizontal overflow sweep across farmer & account pages in en and ne
    await page.setViewportSize({ width: 375, height: 812 });
    const urls = [
      '/en/farmer',
      '/ne/farmer',
      '/en/farmer/documents',
      '/ne/farmer/documents',
      `/en/farmer/apply/${fixture.liveSchemeId}`,
      `/ne/farmer/apply/${fixture.liveSchemeId}`,
      '/en/farmer/claims',
      '/ne/farmer/claims',
      `/en/farmer/claims/${claimA.id}/voucher`,
      `/ne/farmer/claims/${claimA.id}/voucher`,
      '/en/account/notifications',
      '/ne/account/notifications',
      '/en/account',
      '/ne/account',
    ];
    for (const url of urls) {
      await page.goto(url);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, url).toBeLessThanOrEqual(0);
    }

    // 6. Kathmandu farmer sees municipality mismatch reason and vendor lands on /forbidden
    const ktmCtx = await browser.newContext();
    const ktmPage = await ktmCtx.newPage();
    await loginInBrowser(ktmPage, 'farmer.ktm@agrosadhan.com');
    await ktmPage.goto(`/en/farmer/apply/${fixture.wardSchemeId}`);
    await expect(ktmPage.getByText(/Residency restriction:/i)).toBeVisible();
    await expect(
      ktmPage.getByRole('button', { name: 'Review & Submit Claim' }),
    ).toHaveCount(0);
    await ktmCtx.close();

    const vendorCtx = await browser.newContext();
    const vendorPage = await vendorCtx.newPage();
    await loginInBrowser(vendorPage, 'vendor@agrosadhan.com');
    await vendorPage.goto('/en/farmer');
    await expect(vendorPage).toHaveURL(/\/en\/forbidden$/);
    await vendorCtx.close();
  });
});
