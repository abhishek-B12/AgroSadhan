import { expect, test } from '@playwright/test';
import { loginInBrowser } from './farmer-portal-helpers';
import { clearRateLimits } from './officer-cleanup';

test.describe('API-5b Password BFF Security & Nepali Hydration', () => {
  test.beforeAll(() => {
    clearRateLimits();
  });

  test('/api/password rejects foreign origin with 403 and enforces origin guard', async ({
    request,
  }) => {
    const res = await request.post('/api/password', {
      headers: { Origin: 'http://evil.example' },
      data: {
        currentPassword: 'WrongPassword1',
        newPassword: 'NewPassword2',
      },
    });
    expect(res.status()).toBe(403);
  });

  test('three Nepali pages have zero hydration warnings: /ne/account, /ne/officer/schemes, /ne/officer/vouchers', async ({
    page,
  }) => {
    const warnings: string[] = [];
    page.on('console', (msg) => {
      if (/hydrat/i.test(msg.text())) {
        warnings.push(msg.text());
      }
    });

    await loginInBrowser(page, 'officer@agrosadhan.gov.np');
    for (const p of ['/ne/account', '/ne/officer/schemes', '/ne/officer/vouchers']) {
      await page.goto(p);
      await page.waitForLoadState('networkidle');
    }

    expect(warnings, `Hydration warnings: ${warnings.join(' | ')}`).toHaveLength(0);
  });
});
