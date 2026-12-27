import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { loginInBrowser } from './farmer-portal-helpers';
import { holdConfirmByKeyboard } from './hold-helpers';
import {
  cleanupOfficerArtifactsAndAssert,
  clearRateLimits,
  getMaxIdsSnapshot,
  getSixTableCounts,
  type SixTableCounts,
} from './officer-cleanup';
import {
  createClaimsVerifFixture,
  type ClaimsVerifFixture,
} from './officer-suite-setup';

const SHOT_DIR = path.resolve(__dirname, '../../design-review/d3b');
const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('D3c Officer Keyboard Hold, Claim Detail Shots, and Motion Matrix', () => {
  let beforeCounts: SixTableCounts;
  let maxIdsBefore: { maxNotifId: number; maxSchemeId: number };
  let fx!: ClaimsVerifFixture;

  test.beforeAll(async ({ request }) => {
    clearRateLimits();
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    beforeCounts = getSixTableCounts();
    maxIdsBefore = getMaxIdsSnapshot();
    fx = await createClaimsVerifFixture(request, RUN_ID);
  });

  test.afterAll(() => {
    cleanupOfficerArtifactsAndAssert({
      label: 'd3c-checks.spec.ts',
      beforeCounts,
      emails: fx?.emails ?? [],
      phones: fx?.phones ?? [],
      schemeIds: fx?.schemeIds ?? [],
      maxNotifIdBefore: maxIdsBefore.maxNotifId,
      maxSchemeIdBefore: maxIdsBefore.maxSchemeId,
    });
    clearRateLimits();
  });

  test('claim detail screenshots in en/ne at 375 and 1280 and keyboard hold approves claim after 3 ticks', async ({
    page,
  }) => {
    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    const detailPath = `/officer/claims/${fx.claim1Id}?schemeId=${fx.bharatpurSchemeId}`;

    for (const locale of ['en', 'ne'] as const) {
      for (const vp of [
        { width: 375, height: 812 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await page.goto(`/${locale}${detailPath}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.screenshot({
          path: path.join(SHOT_DIR, `officer-claim-detail-${locale}-${vp.width}.png`),
          fullPage: false,
        });
      }
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/en${detailPath}`);
    const approveBtn = page.getByRole('button', { name: 'Approve Claim' });
    await expect(approveBtn).toBeDisabled();

    await page.getByLabel('Name matches citizenship scan').check();
    await expect(approveBtn).toBeDisabled();
    await page.getByLabel('Citizenship number matches record').check();
    await expect(approveBtn).toBeDisabled();
    await page.getByLabel('Land paper and area match').check();
    await expect(approveBtn).toBeEnabled();

    await approveBtn.click();
    const confirmBtn = page.getByRole('dialog').getByRole('button', {
      name: 'Confirm Approval',
    });
    await holdConfirmByKeyboard(page, confirmBtn);
    await expect(page.getByText(fx.claim1Voucher)).toBeVisible();
  });

  test('all 13 console routes pass Full, Fewer, and Off motion modes at 375 and 1280 with zero overflow or console errors', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!/favicon/i.test(text)) consoleErrors.push(text);
      }
    });

    const groups = [
      { login: 'vendor@agrosadhan.com', paths: ['/vendor', '/vendor/products'] },
      {
        login: 'officer@agrosadhan.gov.np',
        paths: [
          '/officer',
          '/officer/claims',
          '/officer/verifications',
          '/officer/schemes',
          '/officer/vouchers',
        ],
      },
      {
        login: 'admin@agrosadhan.gov.np',
        paths: [
          '/admin',
          '/admin/users',
          '/admin/officers',
          '/admin/vendors',
          '/admin/categories',
          '/admin/moderation',
        ],
      },
    ];

    const modes = ['full', 'lite', 'reduced'] as const;

    for (const group of groups) {
      await loginInBrowser(page, group.login);
      for (const mode of modes) {
        await page.context().addCookies([
          { name: 'ag_motion', value: mode, url: 'http://localhost:3001' },
        ]);
        await page.addInitScript((m) => {
          try {
            window.localStorage.setItem('ag_motion', m);
          } catch {}
        }, mode);

        for (const vp of [
          { width: 375, height: 812 },
          { width: 1280, height: 800 },
        ]) {
          await page.setViewportSize(vp);
          for (const p of group.paths) {
            await page.goto(`/en${p}`);
            const check = await page.evaluate(() => {
              const docOverflow =
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth;
              const clipped: string[] = [];
              for (const el of document.querySelectorAll('h1, h2, button')) {
                const style = window.getComputedStyle(el);
                if (
                  style.display === 'none' ||
                  style.visibility === 'hidden' ||
                  el.getBoundingClientRect().width === 0
                ) {
                  continue;
                }
                if (
                  style.overflowX === 'hidden' &&
                  el.scrollWidth > el.clientWidth + 2 &&
                  style.textOverflow !== 'ellipsis'
                ) {
                  clipped.push((el.textContent || '').trim().slice(0, 30));
                }
              }
              return { docOverflow, clipped, motion: document.documentElement.dataset.motion };
            });

            expect(
              check.docOverflow,
              `${p} [${mode}] @${vp.width}px horizontal overflow`,
            ).toBeLessThanOrEqual(1);
            expect(
              check.clipped,
              `${p} [${mode}] @${vp.width}px clipped text: ${check.clipped.join(', ')}`,
            ).toEqual([]);
          }
        }
      }
    }

    expect(
      consoleErrors,
      `Console errors: ${consoleErrors.join(' | ')}`,
    ).toEqual([]);
  });
});
