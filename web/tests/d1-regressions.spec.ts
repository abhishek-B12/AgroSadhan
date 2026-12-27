import { expect, test } from '@playwright/test';

test.describe('D1 Component Regression Suite', () => {
  test('HoldButton fires once on real mouse hold and ignores repeat holds until reset', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');
    await page.locator('[data-motion-choice="full"]').first().click();

    const holdBtn = page.getByRole('button', { name: 'Hold to Revoke Claim' });
    const count = page.getByTestId('hold-confirmed-count');
    await holdBtn.scrollIntoViewIfNeeded();
    const box = await holdBtn.boundingBox();
    expect(box).not.toBeNull();

    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;

    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'confirmed', {
      timeout: 1500,
    });
    await page.mouse.up();
    await expect(count).toContainText('1');

    // Second hold after confirmation does not fire again without explicit reset
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'confirmed');
    await expect(count).toContainText('1');

    await page.getByRole('button', { name: 'Reset Hold' }).click();
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'idle');
  });

  test('HoldButton in Reduced mode enforces 500ms arm delay and 5s expiry', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/dev/ui');

    const holdBtn = page.getByRole('button', { name: 'Hold to Revoke Claim' });
    const count = page.getByTestId('hold-confirmed-count');

    await holdBtn.click();
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'armed');
    await holdBtn.click();
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'armed');
    await expect(count).toContainText('0');

    await page.waitForTimeout(550);
    await holdBtn.click();
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'confirmed');
    await expect(count).toContainText('1');

    const primaryHold = page.getByRole('button', { name: 'Hold Primary Action' });
    await primaryHold.click();
    await expect(primaryHold).toHaveAttribute('data-hold-state', 'armed');
    await page.waitForTimeout(5200);
    await expect(primaryHold).toHaveAttribute('data-hold-state', 'idle');
  });

  test('Sheet keeps focus and skips enter animation across parent re-renders', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');
    await page.getByRole('button', { name: 'Open Review Sheet' }).click();

    const sheet = page.getByTestId('ag-sheet');
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(380);

    const rerenderBtn = page.getByTestId('sheet-rerender-btn');
    await rerenderBtn.focus();
    await rerenderBtn.click();

    await expect(page.getByTestId('sheet-rerender-count')).toContainText('1');
    await expect(rerenderBtn).toBeFocused();
    await expect(sheet).toBeVisible();

    const runningEnterAnims = await sheet.evaluate(
      (el) => el.getAnimations().filter((a) => a.playState === 'running').length,
    );
    expect(runningEnterAnims).toBe(0);
  });

  test('Five-tab LiquidTabs strip keeps single row at 375px and follows active tab', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/en/dev/ui');

    const tabs = page.locator('[data-testid="liquid-tabs-strip"] [role="tab"]');
    await expect(tabs).toHaveCount(5);
    await tabs.nth(0).scrollIntoViewIfNeeded();

    const yPositions: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const box = await tabs.nth(i).boundingBox();
      expect(box).not.toBeNull();
      yPositions.push(Math.round(box!.y));
    }
    const maxY = Math.max(...yPositions);
    const minY = Math.min(...yPositions);
    expect(maxY - minY).toBeLessThanOrEqual(2);

    const fifthTab = page.getByRole('tab', { name: 'Deadlines' });
    await fifthTab.scrollIntoViewIfNeeded();
    await fifthTab.click();
    await page.waitForTimeout(340);

    const tabBox = await fifthTab.boundingBox();
    const indBox = await page.getByTestId('liquid-tabs-indicator').boundingBox();
    expect(tabBox).not.toBeNull();
    expect(indBox).not.toBeNull();
    expect(Math.abs(indBox!.x - tabBox!.x)).toBeLessThanOrEqual(3);
    expect(Math.abs(indBox!.width - tabBox!.width)).toBeLessThanOrEqual(3);
  });

  test('Odometer rolls from 9 to 10 in English and Nepali', async ({ page }) => {
    await page.goto('/en/dev/ui');
    const enUnitOdo = page.locator('[data-odometer="true"][aria-label="9"]');
    await expect(enUnitOdo).toHaveText('9');
    await page.getByRole('button', { name: '+1 unit' }).click();
    await expect(
      page.locator('[data-odometer="true"][aria-label="10"]'),
    ).toHaveText('10');

    await page.goto('/ne/dev/ui');
    const neUnitOdo = page.locator('[data-odometer="true"][aria-label="९"]');
    await expect(neUnitOdo).toHaveText('९');
    await page.getByRole('button', { name: '+१ इकाइ' }).click();
    await expect(
      page.locator('[data-odometer="true"][aria-label="१०"]'),
    ).toHaveText('१०');
  });

  test('HoldButton in Reduced mode re-enables pointer click after resetKey changes', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/dev/ui');

    const primaryHold = page.getByRole('button', { name: 'Hold Primary Action' });
    const count = page.getByTestId('hold-confirmed-count');

    await primaryHold.click();
    await expect(primaryHold).toHaveAttribute('data-hold-state', 'armed');
    await page.waitForTimeout(550);
    await primaryHold.click();
    await expect(primaryHold).toHaveAttribute('data-hold-state', 'confirmed');
    await expect(count).toContainText('1');

    // Clicking again while confirmed does nothing until resetKey changes
    await primaryHold.click();
    await expect(count).toContainText('1');

    await page.getByRole('button', { name: 'Reset Hold' }).click();
    await expect(primaryHold).toHaveAttribute('data-hold-state', 'idle');

    // Pointer click works again after resetKey changes
    await primaryHold.click();
    await expect(primaryHold).toHaveAttribute('data-hold-state', 'armed');
    await page.waitForTimeout(550);
    await primaryHold.click();
    await expect(primaryHold).toHaveAttribute('data-hold-state', 'confirmed');
    await expect(count).toContainText('2');
  });

  test('Odometer rolls forward on 9 to 0 wrap and resumes mid-animation', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');
    const incUnit = page.getByRole('button', { name: '+1 unit' });
    await incUnit.scrollIntoViewIfNeeded();
    await incUnit.click();

    // Units digit slot (0) builds a 20-row doubled strip so 9 -> 0 rolls forward
    const stripRows = await page
      .locator('[data-odometer="true"][aria-label="10"] [data-slot-from-right="0"] > span')
      .count();
    expect(stripRows).toBe(20);

    // Mid-animation interruption: fire two + Rs. 250 clicks 80ms apart during 240ms roll
    const incQuota = page.getByRole('button', { name: '+ Rs. 250' });
    await incQuota.click();
    await page.waitForTimeout(80);
    await incQuota.click();

    const finalQuota = page.locator('[data-odometer="true"][aria-label="Rs. 1,750"]');
    await expect(finalQuota).toHaveText('Rs. 1,750', { timeout: 1500 });
  });
});
