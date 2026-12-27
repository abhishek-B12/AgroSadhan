import { expect, test } from '@playwright/test';
import { adToBs, BS_MONTH_DAYS } from '../src/lib/bs-date';

const ANCHOR_UTC_MS = Date.UTC(2021, 3, 14); // 2078-01-01 BS
const DAY_MS = 86_400_000;

function toIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

test.describe('BS calendar 2078–2090 month boundaries', () => {
  let cursorMs = ANCHOR_UTC_MS;

  for (let year = 2078; year <= 2090; year++) {
    const startMs = cursorMs;
    const months = BS_MONTH_DAYS[year];
    const yearDays = months.reduce((sum, d) => sum + d, 0);

    test(`BS ${year} first and last day of every month`, () => {
      let dayOffset = 0;
      for (let m = 0; m < 12; m++) {
        const len = months[m];
        const firstAd = toIso(startMs + dayOffset * DAY_MS);
        const lastAd = toIso(startMs + (dayOffset + len - 1) * DAY_MS);

        expect(adToBs(firstAd), `BS ${year}-${m + 1}-01`).toEqual({
          year,
          month: m + 1,
          day: 1,
        });
        expect(adToBs(lastAd), `BS ${year}-${m + 1}-${len}`).toEqual({
          year,
          month: m + 1,
          day: len,
        });

        dayOffset += len;
      }
      expect(dayOffset).toBe(yearDays);
    });

    const nextStartMs = cursorMs + yearDays * DAY_MS;

    test(`BS ${year} year sum matches Baisakh 1 delta and Baisakh 1 is April 13-15`, () => {
      const startDate = new Date(startMs);
      expect(startDate.getUTCMonth(), `BS ${year}-01-01 AD month (3=April)`).toBe(3);
      expect(
        startDate.getUTCDate(),
        `BS ${year}-01-01 AD day (${toIso(startMs)})`,
      ).toBeGreaterThanOrEqual(13);
      expect(
        startDate.getUTCDate(),
        `BS ${year}-01-01 AD day (${toIso(startMs)})`,
      ).toBeLessThanOrEqual(15);

      const deltaDays = Math.round((nextStartMs - startMs) / DAY_MS);
      expect(yearDays).toBe(deltaDays);
      if (BS_MONTH_DAYS[year + 1]) {
        expect(adToBs(toIso(nextStartMs))).toEqual({
          year: year + 1,
          month: 1,
          day: 1,
        });
      }
    });

    cursorMs = nextStartMs;
  }
});
