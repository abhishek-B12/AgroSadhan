import type { AppLocale } from './formatters';

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const;

function toDevanagariDigits(value: string): string {
  return value.replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

export interface BsDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..32
}

/**
 * Month lengths for Bikram Sambat 2078-2090.
 * Anchor: BS 2078-01-01 = AD 2021-04-14 (Nepal Panchanga Nirnayak Bikas Samiti).
 * Verified against published conversions from hamropatro.com, nepalicalendar.com,
 * nepcal.com, and ashesh.com.np (BS 2078..2090 Baisakh 1 + 2026-12-21 = Poush 6, 2083).
 */
export const BS_MONTH_DAYS: Readonly<Record<number, readonly number[]>> = {
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2021-04-14
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2022-04-14
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], // 365 -> 2023-04-14
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], // 366 -> 2024-04-13 (live verified hamropatro.com)
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2025-04-14 (live verified hamropatro.com)
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 -> 2026-04-14 (live verified hamropatro.com)
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30], // 365 -> 2027-04-14
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30], // 366 -> 2028-04-13
  2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 365 -> 2029-04-14
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30], // 366 -> 2030-04-14
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30], // 365 -> 2031-04-15
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 365 -> 2032-04-14
  2090: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 365 -> 2033-04-14
};

const BS_START_YEAR = 2078;
const BS_END_YEAR = 2090;
const ANCHOR_UTC_MS = Date.UTC(2021, 3, 14); // 2021-04-14
const MS_PER_DAY = 86_400_000;

const MONTHS_EN = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

const MONTHS_NE = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
] as const;

const AD_MONTHS_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function parseToUtcMidnightMs(input: string | Date): number | null {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate());
  }
  const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    return Date.UTC(y, m - 1, d);
  }
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

/**
 * Converts a Gregorian (AD) date into Bikram Sambat (BS) for BS 2078-2090.
 * Returns null if invalid or outside the supported table range.
 */
export function adToBs(input: string | Date): BsDate | null {
  const targetMs = parseToUtcMidnightMs(input);
  if (targetMs === null) return null;

  let remainingDays = Math.round((targetMs - ANCHOR_UTC_MS) / MS_PER_DAY);
  if (remainingDays < 0) return null;

  for (let year = BS_START_YEAR; year <= BS_END_YEAR; year++) {
    const months = BS_MONTH_DAYS[year];
    for (let m = 0; m < 12; m++) {
      const dim = months[m];
      if (remainingDays < dim) {
        return { year, month: m + 1, day: remainingDays + 1 };
      }
      remainingDays -= dim;
    }
  }
  return null;
}

export function formatBsDate(input: string | Date, locale: AppLocale): string | null {
  const bs = adToBs(input);
  if (!bs) return null;
  const monthName = locale === 'ne' ? MONTHS_NE[bs.month - 1] : MONTHS_EN[bs.month - 1];
  const day = locale === 'ne' ? toDevanagariDigits(String(bs.day)) : String(bs.day);
  const year = locale === 'ne' ? toDevanagariDigits(String(bs.year)) : String(bs.year);
  return `${day} ${monthName} ${year}`;
}

export function formatBsShort(input: string | Date, locale: AppLocale): string | null {
  const bs = adToBs(input);
  if (!bs) return null;
  const mm = String(bs.month).padStart(2, '0');
  const dd = String(bs.day).padStart(2, '0');
  const raw = `${bs.year}-${mm}-${dd}`;
  return locale === 'ne' ? toDevanagariDigits(raw) : raw;
}

export function formatAdShort(input: string | Date): string {
  const ms = parseToUtcMidnightMs(input);
  if (ms === null) return String(input);
  const d = new Date(ms);
  return `${d.getUTCDate()} ${AD_MONTHS_SHORT_EN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatBsAdParts(
  input: string | Date,
  locale: AppLocale,
): { bs: string | null; ad: string } {
  const bs = formatBsDate(input, locale);
  const ad = formatAdShort(input);
  return { bs, ad };
}
