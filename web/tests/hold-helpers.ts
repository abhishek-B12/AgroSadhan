import type { Locator, Page } from '@playwright/test';

export async function holdConfirmButton(
  page: Page,
  button: Locator,
  holdMs = 750,
): Promise<void> {
  await button.waitFor({ state: 'visible' });
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  if (!box) {
    throw new Error('HoldButton has no bounding box');
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(holdMs);
  await page.mouse.up();
}

export async function holdConfirmByKeyboard(
  page: Page,
  button: Locator,
  holdMs = 750,
): Promise<void> {
  await button.waitFor({ state: 'visible' });
  await button.focus();
  await page.keyboard.down('Space');
  await page.waitForTimeout(holdMs);
  await page.keyboard.up('Space');
}
