import { expect, test } from '@playwright/test';

test.describe('D2e UI Checks', () => {
  test('signed out header holds at most 5 action controls and notice board lists live schemes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');

    const actionCount = await page
      .locator('[data-testid="header-actions"] a:visible, [data-testid="header-actions"] button:visible')
      .count();
    expect(actionCount).toBeLessThanOrEqual(5);

    const noticeBoard = page.getByTestId('home-notice-board');
    await expect(noticeBoard).toBeVisible();
    await expect(noticeBoard.locator('a[href*="/subsidies/"]').first()).toBeVisible();

    await page.setViewportSize({ width: 375, height: 812 });
    const mobileHeaderControls = await page
      .locator('header a:visible, header button:visible')
      .count();
    expect(mobileHeaderControls).toBeLessThanOrEqual(3);
  });

  test('display settings persist theme and animations across reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');

    await page.getByTestId('display-settings-trigger').click();
    const dialog = page.getByRole('dialog', { name: 'Display settings' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Dark').check();
    await dialog.getByLabel('Off, saves data').check();
    await dialog.getByRole('button', { name: 'Done' }).click();

    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'lite');

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'lite');
  });

  test('Save-Data emulation resolves animations default to lite', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        value: { saveData: true, effectiveType: '2g' },
      });
    });
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'lite');
  });
});
