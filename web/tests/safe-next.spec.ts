import { expect, test } from '@playwright/test';
import { safeNextPath } from '../src/lib/safe-next';

export const HOSTILE_NEXT_INPUTS: ReadonlyArray<{
  label: string;
  input: string | null | undefined;
}> = [
  { label: 'empty string', input: '' },
  { label: 'whitespace only', input: '   ' },
  { label: 'protocol-relative double slash', input: '//evil.example' },
  { label: 'triple slash', input: '///evil.example/en/farmer' },
  { label: 'slash backslash open redirect', input: '/\\evil.example' },
  { label: 'leading backslash', input: '\\evil.example' },
  { label: 'https absolute URL', input: 'https://evil.example/en/farmer' },
  {
    label: 'http absolute URL on same host',
    input: 'http://localhost:3001/en/farmer',
  },
  { label: 'javascript scheme', input: 'javascript:alert(1)' },
  { label: 'data scheme', input: 'data:text/html,<script>alert(1)</script>' },
  { label: 'encoded slash prefix', input: '/%2fevil.example' },
  { label: 'encoded uppercase slash prefix', input: '/%2F%2Fevil.example' },
  { label: 'encoded backslash prefix', input: '/%5cevil.example' },
  { label: 'raw encoded leading slash without slash', input: '%2fen/farmer' },
  { label: 'CRLF control characters', input: '/en/farmer\r\nSet-Cookie: a=b' },
  { label: 'null byte control character', input: '/en/farmer\0evil' },
  { label: 'missing locale prefix', input: '/farmer' },
  { label: 'unknown locale prefix', input: '/fr/farmer' },
  { label: 'dot-dot traversal attempt', input: '/en/farmer/../admin' },
  { label: 'credentials @ host injection', input: '//@evil.example/en/farmer' },
  {
    label: 'path exceeding 300 characters',
    input: `/en/farmer?q=${'a'.repeat(300)}`,
  },
];

test.describe('safeNextPath open redirect protection', () => {
  test('rejects all hostile inputs and returns fallback home', () => {
    expect(HOSTILE_NEXT_INPUTS.length).toBeGreaterThanOrEqual(15);

    for (const item of HOSTILE_NEXT_INPUTS) {
      expect(safeNextPath(item.input, 'en'), item.label).toBe('/en');
      expect(safeNextPath(item.input, 'ne', 'FARMER'), item.label).toBe(
        '/ne/farmer',
      );
    }

    expect(safeNextPath(null, 'en', 'ADMIN')).toBe('/en/admin');
    expect(safeNextPath(undefined, 'ne', 'VENDOR')).toBe('/ne/vendor');
  });

  test('refuses paths belonging to another role and accepts valid scoped paths', () => {
    expect(safeNextPath('/en/admin', 'en', 'FARMER')).toBe('/en/farmer');
    expect(safeNextPath('/en/vendor/products', 'en', 'FARMER')).toBe(
      '/en/farmer',
    );
    expect(safeNextPath('/ne/officer/claims', 'ne', 'VENDOR')).toBe(
      '/ne/vendor',
    );
    expect(safeNextPath('/en/farmer', 'en', 'OFFICER')).toBe('/en/officer');
    expect(safeNextPath('/en/admin', 'en', 'OFFICER')).toBe('/en/officer');

    expect(safeNextPath('/en/officer', 'en', 'ADMIN')).toBe('/en/officer');
    expect(
      safeNextPath('/ne/officer/claims?status=PENDING', 'ne', 'ADMIN'),
    ).toBe('/ne/officer/claims?status=PENDING');
    expect(safeNextPath('/en/farmer', 'en', 'ADMIN')).toBe('/en/admin');
    expect(safeNextPath('/en/vendor/products', 'en', 'ADMIN')).toBe(
      '/en/admin',
    );

    expect(safeNextPath('/en/farmer?tab=claims#top', 'en', 'FARMER')).toBe(
      '/en/farmer?tab=claims#top',
    );
    expect(safeNextPath('/ne/account', 'en', 'FARMER')).toBe('/ne/account');
    expect(
      safeNextPath('/en/marketplace?category=seeds', 'en', 'OFFICER'),
    ).toBe('/en/marketplace?category=seeds');
  });
});
