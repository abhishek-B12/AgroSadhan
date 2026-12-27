import { expect, test } from '@playwright/test';
import { sanitizeMarketplaceQuery } from '../src/lib/catalog-query';
import { daysLeft, formatDeadline, formatMoney } from '../src/lib/formatters';
import { productImageSrc } from '../src/lib/product-image';

test.describe('Public catalog helpers', () => {
  test('productImageSrc rewrites exact image paths and rejects hostile inputs', () => {
    const validHex = '0123456789abcdef0123456789abcdef';
    expect(productImageSrc(`/api/v1/products/images/${validHex}.jpg`)).toBe(
      `/api/proxy/products/images/${validHex}.jpg`,
    );
    expect(productImageSrc(`/api/v1/products/images/${validHex}.png`)).toBe(
      `/api/proxy/products/images/${validHex}.png`,
    );
    expect(productImageSrc(`/api/v1/products/images/${validHex}.webp`)).toBe(
      `/api/proxy/products/images/${validHex}.webp`,
    );

    const hostile = [
      null,
      undefined,
      '',
      `https://evil.example/api/v1/products/images/${validHex}.jpg`,
      `/api/v1/products/images/${validHex}.svg`,
      `/api/v1/products/images/${validHex.toUpperCase()}.png`,
      '/api/v1/products/images/short.jpg',
      `/api/v1/products/images/${validHex}.jpg?x=1`,
      `/api/v1/products/images/../${validHex}.jpg`,
      '/uploads/legacy.png',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
    ];

    for (const candidate of hostile) {
      expect(productImageSrc(candidate), String(candidate)).toBeNull();
    }
  });

  test('formatMoney, formatDeadline, and daysLeft format locales and deadlines cleanly', () => {
    expect(formatMoney(123456.5, 'en')).toBe('Rs. 1,23,456.50');
    expect(formatMoney('123456.50', 'ne')).toBe('Rs. १,२३,४५६.५०');
    expect(formatMoney(-450, 'en')).toBe('-Rs. 450.00');

    const enDeadline = formatDeadline('2026-12-31T00:00:00.000Z', 'en');
    const neDeadline = formatDeadline('2026-12-31T00:00:00.000Z', 'ne');
    expect(enDeadline).toContain('2026');
    expect(neDeadline).toContain('२०२६');

    const now = new Date('2026-12-14T00:00:00.000Z');
    expect(daysLeft('2026-12-19T00:00:00.000Z', now)).toBe(5);
    expect(daysLeft('2026-12-14T12:00:00.000Z', now)).toBe(1);
    expect(daysLeft('2026-12-13T23:59:00.000Z', now)).toBe(-1);
    expect(daysLeft('invalid-date', now)).toBeNull();
  });

  test('sanitizeMarketplaceQuery ignores invalid values and keeps valid params', () => {
    const clean = sanitizeMarketplaceQuery({
      search: '  paddy seeds  ',
      categoryId: '-5',
      categorySlug: '../etc/passwd',
      minPrice: 'abc',
      maxPrice: '2500.50',
      municipalityId: '2',
      wardId: '0',
      subsidyAvailable: '1',
      page: 'foo',
    });

    expect(clean).toEqual({
      search: 'paddy seeds',
      maxPrice: 2500.5,
      municipalityId: 2,
      subsidyAvailable: true,
      page: 1,
      limit: 12,
    });
  });
});
