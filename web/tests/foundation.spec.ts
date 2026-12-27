import { expect, test } from '@playwright/test';

test.describe('AgroSadhan Web Foundation', () => {
  test('home page loads in en and ne with helpline footer and no CDN requests', async ({
    page,
  }) => {
    const externalFontOrScriptUrls: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (
        !url.startsWith('http://localhost:3001') &&
        !url.startsWith('http://127.0.0.1:3001') &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:')
      ) {
        externalFontOrScriptUrls.push(url);
      }
    });

    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Municipal farm grants and local equipment',
      }),
    ).toBeVisible();
    await expect(page.getByText('1660-01-SADHAN')).toBeVisible();

    await page.goto('/ne');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ne');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'पालिकाको कृषि अनुदान र स्थानीय सामग्री सूची',
      }),
    ).toBeVisible();
    await expect(page.getByText('1660-01-SADHAN')).toBeVisible();

    expect(externalFontOrScriptUrls).toEqual([]);
  });

  test('language switch preserves the current path', async ({ page }) => {
    await page.goto('/en/styleguide');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.getByRole('link', { name: 'नेपाली' }).click();
    await expect(page).toHaveURL(/\/ne\/styleguide$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ne');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'एग्रोसाधन डिजाइन प्रणाली तथा UI किट',
      }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'EN' }).click();
    await expect(page).toHaveURL(/\/en\/styleguide$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('theme switch toggles dark class and persists across reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');
    const html = page.locator('html');

    await page.getByTestId('display-settings-trigger').click();
    const dialog = page.getByRole('dialog', { name: 'Display settings' });
    await dialog.getByLabel('Dark').check();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.getByTestId('display-settings-trigger').click();
    await page.getByRole('dialog', { name: 'Display settings' }).getByLabel('Light').check();
    await page.getByRole('dialog', { name: 'Display settings' }).getByRole('button', { name: 'Done' }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test('styleguide renders cleanly at 375px and 1280px in en/ne and light/dark', async ({
    page,
  }) => {
    for (const locale of ['en', 'ne'] as const) {
      for (const viewport of [
        { width: 375, height: 812 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(viewport);
        await page.goto(`/${locale}/styleguide`);

        for (const mode of ['light', 'dark'] as const) {
          await page.evaluate((targetMode) => {
            window.localStorage.setItem('ag_theme', targetMode);
            document.documentElement.classList.toggle(
              'dark',
              targetMode === 'dark',
            );
          }, mode);

          await expect(page.locator('h1')).toBeVisible();

          const overflow = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));
          expect(overflow.scrollWidth).toBeLessThanOrEqual(
            overflow.clientWidth + 1,
          );
        }
      }
    }
  });

  test('keyboard navigation hits skip link first and traps/closes modal with keyboard', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en/styleguide');

    await page.keyboard.press('Tab');
    const focusedHref = await page.evaluate(() =>
      document.activeElement?.getAttribute('href'),
    );
    expect(focusedHref).toBe('#main-content');

    const triggerButton = page.getByRole('button', {
      name: 'Open Confirmation Modal',
    });
    await triggerButton.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const insideModal = await page.evaluate(() => {
        const modal = document.querySelector('[role="dialog"]');
        return Boolean(modal && modal.contains(document.activeElement));
      });
      expect(insideModal).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(triggerButton).toBeFocused();
  });

  test('every form control in styleguide has an accessible label', async ({
    page,
  }) => {
    await page.goto('/en/styleguide');

    const unlabeledControls = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll('main input, main select, main textarea'),
      );
      const issues: string[] = [];

      for (const el of controls) {
        const id = el.getAttribute('id');
        const ariaLabel = el.getAttribute('aria-label');
        const ariaLabelledBy = el.getAttribute('aria-labelledby');
        const wrappingLabel = el.closest('label');
        const explicitLabel = id
          ? document.querySelector(`label[for="${CSS.escape(id)}"]`)
          : null;

        const labelText = (
          explicitLabel?.textContent ||
          wrappingLabel?.textContent ||
          ariaLabel ||
          (ariaLabelledBy
            ? document.getElementById(ariaLabelledBy)?.textContent
            : '') ||
          ''
        ).trim();

        if (!labelText) {
          issues.push(`${el.tagName}#${id || '<missing-id>'}`);
        }
      }

      return issues;
    });

    expect(unlabeledControls).toEqual([]);
  });

  test('protected paths redirect unauthenticated visitors to login with next param', async ({
    page,
  }) => {
    await page.goto('/en/farmer/claims?tab=pending');
    await expect(page).toHaveURL(
      /\/en\/login\?next=%2Fen%2Ffarmer%2Fclaims%3Ftab%3Dpending$/,
    );

    await page.goto('/ne/account/profile');
    await expect(page).toHaveURL(
      /\/ne\/login\?next=%2Fne%2Faccount%2Fprofile$/,
    );
  });
});
