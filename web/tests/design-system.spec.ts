import { expect, test } from '@playwright/test';

test.describe('Design System Interactive Gallery (/dev/ui)', () => {
  test('reduced motion emulation disables transforms and uses 2-step HoldButton fallback', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/dev/ui');

    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    await expect(
      page.locator('[data-motion-choice="reduced"]').first(),
    ).toHaveAttribute('aria-pressed', 'true');

    const toggle = page.getByRole('switch', { name: 'Municipal subsidy alert' });
    await toggle.click();
    const thumbTransform = await page
      .getByTestId('toggle-thumb')
      .evaluate((el) => getComputedStyle(el).transform);
    expect(thumbTransform).toBe('none');

    const docsTab = page.getByRole('tab', { name: 'Documents' });
    await docsTab.click();
    const indicatorTransform = await page
      .getByTestId('liquid-tabs-indicator')
      .evaluate((el) => getComputedStyle(el).transform);
    expect(indicatorTransform).toBe('none');

    await expect(page.locator('.ag-reveal')).toHaveCount(0);

    const holdBtn = page.getByRole('button', { name: 'Hold to Revoke Claim' });
    await holdBtn.focus();
    await page.keyboard.press('Enter');
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'armed');
    await page.waitForTimeout(550);
    await page.keyboard.press('Enter');
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'confirmed');
    await expect(page.getByTestId('hold-confirmed-count')).toContainText('1');
  });

  test('HoldButton confirms after 600ms keyboard hold and cancels on early release', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');
    await page.locator('[data-motion-choice="full"]').first().click();

    const holdBtn = page.getByRole('button', { name: 'Hold to Revoke Claim' });
    await holdBtn.focus();

    await page.keyboard.down(' ');
    await page.waitForTimeout(220);
    await page.keyboard.up(' ');
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'idle');
    await expect(page.getByTestId('hold-confirmed-count')).toContainText('0');

    await page.keyboard.down(' ');
    await expect(holdBtn).toHaveAttribute('data-hold-state', 'confirmed', {
      timeout: 1500,
    });
    await page.keyboard.up(' ');
    await expect(page.getByTestId('hold-confirmed-count')).toContainText('1');
  });

  test('Sheet ignores slow short drag, dismisses on fast flick, and traps focus with Escape return', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');
    const openBtn = page.getByRole('button', { name: 'Open Review Sheet' });
    await openBtn.click();

    const sheet = page.getByTestId('ag-sheet');
    await expect(sheet).toBeVisible();

    const handle = page.getByTestId('sheet-drag-handle');
    const box = await handle.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;

    // Slow short drag (velocity << 0.5 px/ms, distance < 40%) stays open
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(220);
    await page.mouse.move(cx, cy + 36, { steps: 10 });
    await page.waitForTimeout(160);
    await page.mouse.up();
    await expect(sheet).toBeVisible();

    // Fast flick downward (> 0.5 px/ms) dismisses cleanly
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(5);
    await page.mouse.move(cx, cy + 160, { steps: 2 });
    await page.mouse.up();
    await expect(sheet).toHaveCount(0);

    // Escape closes and returns focus to trigger
    await openBtn.click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(openBtn).toBeFocused();
  });

  test('Odometer renders exact accessible final values in English and Nepali', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');
    const enOdo = page.locator('[data-odometer="true"]').last();
    await expect(enOdo).toHaveAttribute('aria-label', 'Rs. 1,250');
    await expect(enOdo).toHaveText('Rs. 1,250');

    await page.getByRole('button', { name: '+ Rs. 250' }).click();
    await expect(enOdo).toHaveAttribute('aria-label', 'Rs. 1,500');
    await expect(enOdo).toHaveText('Rs. 1,500');

    await page.goto('/ne/dev/ui');
    const neOdo = page.locator('[data-odometer="true"]').last();
    await expect(neOdo).toHaveAttribute('aria-label', 'Rs. १,२५०');
    await expect(neOdo).toHaveText('Rs. १,२५०');

    await page.getByRole('button', { name: '+ रु. २५०' }).click();
    await expect(neOdo).toHaveAttribute('aria-label', 'Rs. १,५००');
    await expect(neOdo).toHaveText('Rs. १,५००');
  });

  test('SearchExpand opens on Ctrl+K, navigates results by arrow keys, and routes cleanly', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui', { waitUntil: 'networkidle' });
    await expect(
      page.locator('[data-shortcut-ready="true"]').first(),
    ).toBeVisible();
    await page.keyboard.press('Control+k');

    const dialog = page.getByRole('dialog', { name: 'Quick navigation search' });
    await expect(dialog).toBeVisible();
    const combo = page.getByRole('combobox', {
      name: 'Search products, schemes, and pages',
    });
    await expect(combo).toBeFocused();

    await page.keyboard.press('ArrowDown');
    const selectedOptions = dialog.locator('[role="option"][aria-selected="true"]');
    await expect(selectedOptions).toHaveCount(1);
    await expect(selectedOptions.first()).toContainText('Sprayer');

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    await page.keyboard.press('Control+k');
    await combo.fill('Active Municipal');
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/en\/subsidies$/);
  });

  test('LiquidTabs ends aligned after mid-flight interruption and UndoToast restores rows', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');

    const docsTab = page.getByRole('tab', { name: 'Documents' });
    const disbTab = page.getByRole('tab', { name: 'Disbursement' });
    await docsTab.click();
    await page.waitForTimeout(35);
    await disbTab.click();

    await page.waitForTimeout(340);
    const tabsRoot = page.locator('[data-active-tab]').first();
    await expect(tabsRoot).toHaveAttribute('data-active-tab', 'irrigation');

    const tabBox = await disbTab.boundingBox();
    const indBox = await page.getByTestId('liquid-tabs-indicator').boundingBox();
    expect(tabBox).not.toBeNull();
    expect(indBox).not.toBeNull();
    expect(Math.abs(indBox!.x - tabBox!.x)).toBeLessThanOrEqual(3);
    expect(Math.abs(indBox!.width - tabBox!.width)).toBeLessThanOrEqual(3);

    const draftRow = page.locator('[data-undo-row-id="draft-1"]');
    await expect(draftRow).toBeVisible();
    await draftRow.getByRole('button', { name: 'Remove' }).click();
    await expect(draftRow).toHaveCount(0);

    const undoToast = page.locator('[data-undo-toast-id="draft-1"]');
    await expect(undoToast).toBeVisible();
    await undoToast.getByRole('button', { name: 'Undo' }).click();
    await expect(draftRow).toBeVisible();
  });

  test('Skeleton swap preserves zero layout shift and SmartHeader stays visible while open', async ({
    page,
  }) => {
    await page.goto('/en/dev/ui');

    await page.evaluate(() => {
      (window as unknown as { __agCls?: number }).__agCls = 0;
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
          };
          if (!shift.hadRecentInput) {
            (window as unknown as { __agCls: number }).__agCls += shift.value;
          }
        }
      });
      obs.observe({ type: 'layout-shift', buffered: false });
    });

    await page.getByRole('button', { name: 'Show skeletons' }).click();
    await page.waitForTimeout(120);
    const cls = await page.evaluate(
      () => (window as unknown as { __agCls?: number }).__agCls ?? 0,
    );
    expect(cls).toBe(0);

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(80);
    await page.evaluate(() => window.scrollTo(0, 800));
    await expect(page.locator('header').first()).toHaveAttribute(
      'data-smart-hidden',
      'true',
    );
    await page.evaluate(() => window.scrollTo(0, 500));
    await expect(page.locator('header').first()).toHaveAttribute(
      'data-smart-hidden',
      'false',
    );

    await expect(
      page.locator('[data-shortcut-ready="true"]').first(),
    ).toBeVisible();
    await page.keyboard.press('Control+k');
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(page.locator('header').first()).toHaveAttribute(
      'data-smart-hidden',
      'false',
    );
    await page.keyboard.press('Escape');

    await page.locator('header nav a').first().focus();
    await page.evaluate(() => window.scrollTo(0, 1100));
    await expect(page.locator('header').first()).toHaveAttribute(
      'data-smart-hidden',
      'false',
    );
  });
});
