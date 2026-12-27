import { z } from 'zod';
import { normalizeDigits } from '../formatters';
import { VOUCHER_CODE_REGEX } from '../officer-normalizers';

function formatKathmanduYmd(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getTomorrowDateInputMin(now: Date = new Date()): string {
  const todayKathmandu = formatKathmanduYmd(now);
  const [y, m, d] = todayKathmandu.split('-').map((n) => Number.parseInt(n, 10));
  const tomorrowUtc = new Date(Date.UTC(y, m - 1, d + 1));
  return tomorrowUtc.toISOString().slice(0, 10);
}

export function isTomorrowOrLaterYmd(
  rawDate: string,
  now: Date = new Date(),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    return false;
  }
  return rawDate >= getTomorrowDateInputMin(now);
}

function hasMaxTwoDecimals(value: number): boolean {
  return Math.round(value * 100) === Number((value * 100).toFixed(6));
}

function parseNumericField(raw: string): number {
  const normalized = normalizeDigits(raw).trim();
  if (!normalized) {
    return Number.NaN;
  }
  return Number(normalized);
}

export interface CreateSchemeValidationMessages {
  titleLength: string;
  descriptionRequired: string;
  municipalityRequired: string;
  categoryRequired: string;
  unitRequired: string;
  percentageRange: string;
  maxAmountPositive: string;
  standardPricePositive: string;
  totalQuotaPositive: string;
  perFarmerLimitPositive: string;
  perFarmerLimitExceedsQuota: string;
  fiscalYearRequired: string;
  deadlineFuture: string;
}

export interface CreateSchemeFormValues {
  title: string;
  description: string;
  municipalityId: number;
  wardId: string;
  categoryId: number;
  unitId: number;
  subsidyPercentage: string;
  maxAmount: string;
  standardPrice: string;
  totalQuota: string;
  perFarmerLimit: string;
  fiscalYear: string;
  deadline: string;
  status: 'ACTIVE' | 'DRAFT';
}

export function createSchemeSchema(msgs: CreateSchemeValidationMessages) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(3, msgs.titleLength)
        .max(200, msgs.titleLength),
      description: z
        .string()
        .trim()
        .min(1, msgs.descriptionRequired)
        .max(5000, msgs.descriptionRequired),
      municipalityId: z
        .number({ message: msgs.municipalityRequired })
        .int(msgs.municipalityRequired)
        .min(1, msgs.municipalityRequired),
      wardId: z.string(),
      categoryId: z
        .number({ message: msgs.categoryRequired })
        .int(msgs.categoryRequired)
        .min(1, msgs.categoryRequired),
      unitId: z
        .number({ message: msgs.unitRequired })
        .int(msgs.unitRequired)
        .min(1, msgs.unitRequired),
      subsidyPercentage: z
        .string()
        .refine((val) => {
          const n = parseNumericField(val);
          return (
            Number.isFinite(n) &&
            n >= 0.01 &&
            n <= 100 &&
            hasMaxTwoDecimals(n)
          );
        }, msgs.percentageRange),
      maxAmount: z.string().refine((val) => {
        const n = parseNumericField(val);
        return Number.isFinite(n) && n > 0 && hasMaxTwoDecimals(n);
      }, msgs.maxAmountPositive),
      standardPrice: z.string().refine((val) => {
        if (!val.trim()) return true;
        const n = parseNumericField(val);
        return Number.isFinite(n) && n > 0 && hasMaxTwoDecimals(n);
      }, msgs.standardPricePositive),
      totalQuota: z.string().refine((val) => {
        const n = parseNumericField(val);
        return Number.isInteger(n) && n >= 1;
      }, msgs.totalQuotaPositive),
      perFarmerLimit: z.string().refine((val) => {
        if (!val.trim()) return true;
        const n = parseNumericField(val);
        return Number.isInteger(n) && n >= 1;
      }, msgs.perFarmerLimitPositive),
      fiscalYear: z
        .string()
        .trim()
        .min(2, msgs.fiscalYearRequired)
        .max(30, msgs.fiscalYearRequired),
      deadline: z
        .string()
        .trim()
        .refine((val) => isTomorrowOrLaterYmd(val), msgs.deadlineFuture),
      status: z.enum(['ACTIVE', 'DRAFT']),
    })
    .superRefine((values, ctx) => {
      const quota = parseNumericField(values.totalQuota);
      const perLimit = values.perFarmerLimit.trim()
        ? parseNumericField(values.perFarmerLimit)
        : 1;
      if (
        Number.isInteger(quota) &&
        Number.isInteger(perLimit) &&
        perLimit > quota
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['perFarmerLimit'],
          message: msgs.perFarmerLimitExceedsQuota,
        });
      }
    });
}

export function createReasonSchema(minLen: number, maxLen: number, message: string) {
  return z.object({
    reason: z.string().trim().min(minLen, message).max(maxLen, message),
  });
}

export function createVoucherCodeSchema(formatMessage: string) {
  return z.object({
    code: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => VOUCHER_CODE_REGEX.test(val), formatMessage),
  });
}
