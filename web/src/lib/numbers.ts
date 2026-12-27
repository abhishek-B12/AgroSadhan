import { normalizeDigits } from './formatters';

/**
 * Safely parses Prisma decimal strings or localized digits into finite numbers.
 */
export function toNumber(
  value: number | string | null | undefined,
  fallback = 0,
): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value !== 'string') {
    return fallback;
  }
  const cleaned = normalizeDigits(value).replace(/,/g, '').trim();
  if (!cleaned) {
    return fallback;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Parses nullable numeric fields from API payloads, returning null when absent or invalid.
 */
export function toNullableNumber(
  value: number | string | null | undefined,
): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const numeric = toNumber(value, Number.NaN);
  return Number.isFinite(numeric) ? numeric : null;
}

/**
 * Rounds currency calculations to 2 decimal places consistently with API voucher math.
 */
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
