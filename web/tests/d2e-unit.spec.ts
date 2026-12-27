import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { adToBs, formatBsAdParts } from '../src/lib/bs-date';

const SRC_ROOT = path.resolve(__dirname, '../src');
const EN_JSON = path.resolve(__dirname, '../messages/en.json');

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

test.describe('D2e Unit Checks: BS Dates & Tell Scan', () => {
  test('adToBs matches published conversions and rejects out-of-range dates', () => {
    const cases: Array<[string, { year: number; month: number; day: number } | null]> = [
      ['2021-04-14', { year: 2078, month: 1, day: 1 }],
      ['2022-04-14', { year: 2079, month: 1, day: 1 }],
      ['2023-04-14', { year: 2080, month: 1, day: 1 }],
      ['2024-04-13', { year: 2081, month: 1, day: 1 }],
      ['2025-04-14', { year: 2082, month: 1, day: 1 }],
      ['2026-04-14', { year: 2083, month: 1, day: 1 }],
      ['2026-12-21', { year: 2083, month: 9, day: 6 }],
      ['2027-04-14', { year: 2084, month: 1, day: 1 }],
      ['2028-04-13', { year: 2085, month: 1, day: 1 }],
      ['2031-04-15', { year: 2088, month: 1, day: 1 }],
      ['2033-04-14', { year: 2090, month: 1, day: 1 }],
      ['2026-04-28', { year: 2083, month: 1, day: 15 }],
      ['2026-05-29', { year: 2083, month: 2, day: 15 }],
      ['2026-06-29', { year: 2083, month: 3, day: 15 }],
      ['2026-07-31', { year: 2083, month: 4, day: 15 }],
      ['2026-08-31', { year: 2083, month: 5, day: 15 }],
      ['2026-10-01', { year: 2083, month: 6, day: 15 }],
      ['2026-11-01', { year: 2083, month: 7, day: 15 }],
      ['2026-12-01', { year: 2083, month: 8, day: 15 }],
      ['2026-12-30', { year: 2083, month: 9, day: 15 }],
      ['2027-01-29', { year: 2083, month: 10, day: 15 }],
      ['2027-02-27', { year: 2083, month: 11, day: 15 }],
      ['2027-03-29', { year: 2083, month: 12, day: 15 }],
      ['2027-04-28', { year: 2084, month: 1, day: 15 }],
      ['2027-05-29', { year: 2084, month: 2, day: 15 }],
      ['2027-06-29', { year: 2084, month: 3, day: 15 }],
      ['2027-07-31', { year: 2084, month: 4, day: 15 }],
      ['2027-08-31', { year: 2084, month: 5, day: 15 }],
      ['2027-10-01', { year: 2084, month: 6, day: 15 }],
      ['2027-10-31', { year: 2084, month: 7, day: 15 }],
      ['2027-11-30', { year: 2084, month: 8, day: 15 }],
      ['2027-12-30', { year: 2084, month: 9, day: 15 }],
      ['2028-01-28', { year: 2084, month: 10, day: 15 }],
      ['2028-02-27', { year: 2084, month: 11, day: 15 }],
      ['2028-03-28', { year: 2084, month: 12, day: 15 }],
      ['2020-01-01', null],
      ['2035-01-01', null],
    ];
    for (const [ad, expected] of cases) {
      expect(adToBs(ad), ad).toEqual(expected);
    }

    const outOfRange = formatBsAdParts('2020-05-01', 'en');
    expect(outOfRange.bs).toBeNull();
    expect(outOfRange.ad).toBe('1 May 2020');
  });

  test('tell scan finds no banned classes in web/src or banned words in copy', () => {
    const forbiddenPatterns: Array<[string, RegExp]> = [
      ['rounded-2xl', /\brounded-2xl\b/],
      ['rounded-3xl', /\brounded-3xl\b/],
      ['shadow-lg', /\bshadow-lg\b/],
      ['shadow-xl', /\bshadow-xl\b/],
      ['bg-gradient', /\bbg-gradient-/],
      ['text-transparent', /\btext-transparent\b/],
    ];

    const hits: string[] = [];
    for (const file of walkFiles(SRC_ROOT)) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(SRC_ROOT, file);
      for (const [label, regex] of forbiddenPatterns) {
        if (regex.test(content)) {
          hits.push(`${rel}: ${label}`);
        }
      }
      if (/\bbackdrop-blur\b/.test(content) && !rel.endsWith('ui/sheet.tsx')) {
        hits.push(`${rel}: backdrop-blur outside sheet.tsx`);
      }
    }

    const en = JSON.parse(fs.readFileSync(EN_JSON, 'utf8')) as Record<string, unknown>;
    const bannedWords =
      /\b(modern|seamless|transparent|platform|connects|solutions|empower|mobile-first|all-in-one|journey|leverage|streamline)\b/i;

    const scanStrings = (obj: unknown, prefix: string) => {
      if (typeof obj === 'string') {
        const m = obj.match(bannedWords);
        if (m) hits.push(`en.json:${prefix}: banned word "${m[0]}"`);
        return;
      }
      if (obj && typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj)) {
          scanStrings(v, prefix ? `${prefix}.${k}` : k);
        }
      }
    };

    scanStrings(en, '');

    expect(hits).toEqual([]);
  });
});
