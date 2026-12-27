import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  cleanupFarmerArtifacts,
  getDbBaselineSnapshot,
  loadFixtureJson,
  loginInBrowser,
  TINY_PDF,
  TINY_PNG,
} from './farmer-portal-helpers';

const REPO_ROOT = path.resolve(__dirname, '../..');

function seedUnreadFarmerNotification(): number {
  const script = `
    require('dotenv/config');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      const farmer = await p.user.findUnique({ where: { email: 'farmer@agrosadhan.com' }, select: { id: true, phone: true } });
      const created = await p.notification.create({
        data: {
          userId: farmer.id,
          channel: 'IN_APP',
          templateKey: 'account_verified',
          params: {},
          destination: farmer.phone,
          status: 'SENT',
          sentAt: new Date(),
        },
      });
      process.stdout.write(String(created.id));
      await p.$disconnect();
    })();
  `;
  const out = execFileSync('node', ['-e', script], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, DOTENV_CONFIG_QUIET: 'true' },
  }).trim();
  const digitsMatch = out.match(/(\d+)\s*$/);
  const id = digitsMatch ? Number(digitsMatch[1]) : NaN;
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`Failed to seed notification ID from output: ${out}`);
  }
  return id;
}

function resetLiveSchemeQuota(schemeId: number): void {
  const script = `
    require('dotenv/config');
    const { PrismaClient } = require('@prisma/client');
    (async () => {
      const p = new PrismaClient();
      const s = await p.subsidyScheme.findUnique({ where: { id: ${schemeId} }, select: { totalQuota: true } });
      if (s) {
        await p.subsidyScheme.update({ where: { id: ${schemeId} }, data: { remainingQuota: s.totalQuota } });
      }
      await p.$disconnect();
    })();
  `;
  execFileSync('node', ['-e', script], { cwd: REPO_ROOT, stdio: 'inherit' });
}

test.describe('D2 Interactive Experience', () => {
  let maxNotifIdBefore = 0;
  let liveSchemeId = 0;

  test.beforeAll(async () => {
    const fixture = await loadFixtureJson();
    liveSchemeId = fixture.liveSchemeId;
    maxNotifIdBefore = getDbBaselineSnapshot().maxNotifId;
  });

  test.afterAll(() => {
    if (liveSchemeId > 0) {
      cleanupFarmerArtifacts({
        schemeIds: [liveSchemeId],
        maxNotifIdBefore,
        resetSeedFarmer: true,
      });
      resetLiveSchemeQuota(liveSchemeId);
    }
  });

  test('Cmd+K / Ctrl+K palette finds a live product and navigates to its page', async ({
    page,
  }) => {
    const res = await page.request.get('/api/proxy/products?limit=1&page=1');
    expect(res.ok()).toBe(true);
    const json = (await res.json()) as {
      data?: { items?: Array<{ id: number; title: string }> };
    };
    const product = json.data?.items?.[0];
    expect(product).toBeDefined();

    await page.goto('/en', { waitUntil: 'networkidle' });
    await expect(
      page.locator('[data-shortcut-ready="true"]').first(),
    ).toBeVisible();
    await page.keyboard.press('Control+k');

    const dialog = page.getByRole('dialog', { name: 'Quick navigation search' });
    await expect(dialog).toBeVisible();

    const searchWord = product!.title.split(/\s+/)[0] || product!.title;
    const combo = page.getByRole('combobox');
    await combo.fill(searchWord);

    const hit = dialog.locator('[role="option"]').filter({ hasText: product!.title }).first();
    await expect(hit).toBeVisible({ timeout: 5000 });
    await hit.click();
    await page.waitForURL(new RegExp(`/en/marketplace/${product!.id}$`));
    await expect(page.getByRole('heading', { name: product!.title })).toBeVisible();
  });

  test('Phone marketplace filter Sheet shows active filter count and LiquidNav filters categories', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/en/marketplace');

    const trigger = page.getByTestId('mobile-filters-trigger');
    await expect(trigger).toBeVisible();
    await trigger.click();

    const sheet = page.getByTestId('ag-sheet');
    await expect(sheet).toBeVisible();

    await sheet.getByRole('switch').click();
    await sheet.getByRole('button', { name: 'Apply filters' }).click();
    await expect(sheet).toHaveCount(0);
    await page.waitForURL(/subsidyAvailable=true/);
    await expect(page.getByTestId('active-filter-count')).toContainText('1');

    const navLinks = page.locator('[data-testid="liquid-nav-strip"] a');
    const linkCount = await navLinks.count();
    if (linkCount > 1) {
      await navLinks.nth(1).click();
      await expect(navLinks.nth(1)).toHaveAttribute('aria-current', 'page');
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('Lite motion strips header blur, spotlight overlay, and scroll reveal animation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');
    await page.getByTestId('display-settings-trigger').click();
    const dialog = page.getByRole('dialog', { name: 'Display settings' });
    await dialog.getByLabel('Off, saves data').check();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'lite');

    const headerBlur = await page.locator('header').first().evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        bf: s.backdropFilter || 'none',
        wbf: s.getPropertyValue('-webkit-backdrop-filter') || 'none',
      };
    });
    expect(headerBlur.bf).toBe('none');
    expect(headerBlur.wbf).toBe('none');

    await expect(page.locator('.ag-reveal')).toHaveCount(0);

    await page.goto('/en/marketplace');
    await expect(page.locator('[style*="--spot-opacity"]')).toHaveCount(0);
  });

  test('Reduced motion keeps zero transforms across Home, Marketplace, Claims, and Notifications', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loginInBrowser(page, 'farmer@agrosadhan.com');

    for (const url of ['/en', '/en/marketplace', '/en/farmer/claims', '/en/account/notifications']) {
      await page.goto(url);
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
      const hasIndicatorTransform = await page.evaluate(() => {
        const nodes = document.querySelectorAll('.ag-reveal, [data-testid="toggle-thumb"]');
        return Array.from(nodes).some((n) => getComputedStyle(n).transform !== 'none');
      });
      expect(hasIndicatorTransform).toBe(false);
    }
  });

  test('SwipeRow marks read with UndoToast, keyboard apply confirms in Sheet, and Farmer touch targets >= 48px', async ({
    page,
  }) => {
    const notifId = seedUnreadFarmerNotification();
    await loginInBrowser(page, 'farmer@agrosadhan.com');

    // Upload required documents so keyboard apply readiness passes cleanly
    for (const [docType, buf, name] of [
      ['CITIZENSHIP', TINY_PDF, 'd2-cit.pdf'],
      ['LAND_CERTIFICATE', TINY_PNG, 'd2-land.png'],
    ] as const) {
      const up = await page.request.post('/api/proxy/users/me/documents', {
        headers: { Origin: 'http://localhost:3001' },
        multipart: {
          type: docType,
          file: { name, mimeType: docType === 'CITIZENSHIP' ? 'application/pdf' : 'image/png', buffer: buf },
        },
      });
      expect(up.ok()).toBe(true);
    }

    // Verify >= 48px touch targets on Farmer routes at 375px
    await page.setViewportSize({ width: 375, height: 812 });
    for (const url of ['/en/farmer', '/en/farmer/documents', '/en/farmer/claims']) {
      await page.goto(url);
      const smallTargets = await page.evaluate(() => {
        const root = document.querySelector('main');
        if (!root) return [];
        return Array.from(
          root.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea'),
        )
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
          })
          .map((el) => ({
            text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30),
            height: el.getBoundingClientRect().height,
          }))
          .filter((x) => x.height < 47.5);
      });
      expect(smallTargets, `Small touch targets on ${url}`).toEqual([]);
    }

    // SwipeRow mark-read + UndoToast restore on mobile notifications
    await page.goto('/en/account/notifications');
    const row = page.locator(`li[data-notification-id="${notifId}"]`);
    await expect(row).toBeVisible();
    await expect(row.getByText('Unread', { exact: true })).toBeVisible();

    const pBox = await row.locator('p').last().boundingBox();
    expect(pBox).not.toBeNull();
    await page.mouse.move(pBox!.x + pBox!.width / 2, pBox!.y + pBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(pBox!.x + pBox!.width / 2 - 80, pBox!.y + pBox!.height / 2, { steps: 8 });
    await page.mouse.up();

    const swipeAction = row.getByTestId('swipe-row-action');
    await expect(swipeAction).toBeVisible();
    await swipeAction.click();

    await expect(row).toHaveCount(0);
    const toast = page.locator(`[data-undo-toast-id="${notifId}"]`);
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(row).toBeVisible();
    await expect(row.getByText('Unread', { exact: true })).toBeVisible();

    // Keyboard-only apply flow through Sheet confirmation
    await page.goto(`/en/farmer/apply/${liveSchemeId}`);
    const reviewBtn = page.getByRole('button', { name: 'Review & Submit Claim' });
    await expect(reviewBtn).toBeEnabled();

    const unitsInput = page.locator('#apply-units');
    await unitsInput.focus();
    await unitsInput.fill('1');
    const landInput = page.locator('#apply-land-area');
    await landInput.focus();
    await landInput.fill('2 Bigha Nepal');

    await reviewBtn.focus();
    await page.keyboard.press('Enter');

    const sheet = page.getByTestId('ag-sheet');
    await expect(sheet).toBeVisible();
    const confirmBtn = page
      .getByTestId('sheet-thumb-actions')
      .getByRole('button', { name: 'Confirm & Submit' });
    const confirmBox = await confirmBtn.boundingBox();
    expect(confirmBox).not.toBeNull();
    expect(confirmBox!.height).toBeGreaterThanOrEqual(48);

    await confirmBtn.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/en\/farmer\/claims$/);
  });
});
