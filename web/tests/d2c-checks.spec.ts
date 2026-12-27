import { expect, test } from '@playwright/test';

test.describe('D2c Dedicated Verification Suite', () => {
  test('English pages avoid full Devanagari font and Nepali pages load semibold 600', async ({
    page,
  }) => {
    const enFonts: string[] = [];
    page.on('response', (res) => {
      if (res.request().resourceType() === 'font') {
        enFonts.push(res.url());
      }
    });
    await page.goto('/en', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    expect(enFonts.some((u) => u.includes('noto-sans-devanagari'))).toBe(false);

    await page.goto('/ne', { waitUntil: 'networkidle' });
    const hasLoaded600 = await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(document.fonts).some((f) => {
        if (f.status !== 'loaded') return false;
        const w = String(f.weight).trim();
        if (w === '600') return true;
        const range = w.split(/\s+/).map(Number);
        return range.length === 2 && range[0] <= 600 && range[1] >= 600;
      });
    });
    expect(hasLoaded600).toBe(true);
  });

  test('home heading renders immediately visible with no mask reveal', async ({
    page,
  }) => {
    for (const url of ['/en', '/ne']) {
      await page.goto(url);
      const heading = page.locator('#home-hero-heading');
      await expect(heading).toBeVisible();
      await expect(page.locator('.ag-hero-line-inner')).toHaveCount(0);
    }
    await page.goto('/en');
    const words = ((await page.locator('#home-hero-heading').textContent()) ?? '')
      .trim()
      .split(/\s+/);
    expect(words.length).toBeLessThanOrEqual(9);
  });

  test('theme and motion attributes sit on html in initial SSR before first paint when cookies exist', async ({
    context,
    request,
  }) => {
    const res = await request.get('/en', {
      headers: { Cookie: 'ag_theme=dark; ag_motion=lite' },
    });
    expect(res.ok()).toBe(true);
    const html = await res.text();
    const openTagMatch = html.match(/<html\b[^>]*>/i);
    expect(openTagMatch).not.toBeNull();
    expect(openTagMatch![0]).toContain('data-motion="lite"');
    expect(openTagMatch![0]).toContain('dark');

    await context.addCookies([
      { name: 'ag_theme', value: 'dark', domain: 'localhost', path: '/' },
      { name: 'ag_motion', value: 'lite', domain: 'localhost', path: '/' },
    ]);
    const page = await context.newPage();
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'lite');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });
});
