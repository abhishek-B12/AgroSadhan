import { expect, test } from '@playwright/test';
import {
  VOUCHER_CODE_REGEX,
  buildVoucherCode,
  calculateSchemePreview,
  checkRequiredAccountDocuments,
} from '../src/lib/officer-normalizers';
import {
  getTomorrowDateInputMin,
  isTomorrowOrLaterYmd,
} from '../src/lib/validation/officer';

test.describe('Officer Console Pure Helpers Unit Checks', () => {
  test('calculateSchemePreview computes capped grant and handles empty benchmark', () => {
    expect(
      calculateSchemePreview({
        subsidyPercentage: 40,
        maxAmount: 1500,
        standardPrice: 5000,
      }),
    ).toEqual({
      hasBenchmark: true,
      grantPerUnit: 1500,
      farmerPayPerUnit: 3500,
    });

    expect(
      calculateSchemePreview({
        subsidyPercentage: 25,
        maxAmount: 3000,
        standardPrice: 4000,
      }),
    ).toEqual({
      hasBenchmark: true,
      grantPerUnit: 1000,
      farmerPayPerUnit: 3000,
    });

    expect(
      calculateSchemePreview({
        subsidyPercentage: 40,
        maxAmount: 1500,
        standardPrice: null,
      }),
    ).toEqual({
      hasBenchmark: false,
      grantPerUnit: null,
      farmerPayPerUnit: null,
    });
  });

  test('buildVoucherCode and VOUCHER_CODE_REGEX enforce AG-SUB-YYYY-NNNNN format', () => {
    const code = buildVoucherCode(42, '2026-12-16T08:00:00.000Z');
    expect(code).toBe('AG-SUB-2026-00042');
    expect(VOUCHER_CODE_REGEX.test(code)).toBe(true);
    expect(VOUCHER_CODE_REGEX.test('BAD-123')).toBe(false);
    expect(VOUCHER_CODE_REGEX.test('AG-SUB-26-42')).toBe(false);
  });

  test('checkRequiredAccountDocuments distinguishes farmer vs vendor requirements', () => {
    const citDoc = {
      id: 1,
      type: 'CITIZENSHIP' as const,
      originalName: 'cit.pdf',
      sizeBytes: 120,
      createdAt: '2026-12-15T00:00:00Z',
    };
    const landDoc = { ...citDoc, id: 2, type: 'LAND_CERTIFICATE' as const };
    const bizDoc = { ...citDoc, id: 3, type: 'BUSINESS_REGISTRATION' as const };

    expect(checkRequiredAccountDocuments('FARMER', [citDoc])).toEqual({
      complete: false,
      missingTypes: ['LAND_CERTIFICATE'],
    });
    expect(checkRequiredAccountDocuments('FARMER', [citDoc, landDoc])).toEqual({
      complete: true,
      missingTypes: [],
    });
    expect(checkRequiredAccountDocuments('VENDOR', [])).toEqual({
      complete: false,
      missingTypes: ['BUSINESS_REGISTRATION'],
    });
    expect(checkRequiredAccountDocuments('VENDOR', [bizDoc])).toEqual({
      complete: true,
      missingTypes: [],
    });
  });

  test('deadline check rejects today and past dates and accepts tomorrow', () => {
    const fixedNow = new Date('2026-12-16T06:00:00.000Z');
    const min = getTomorrowDateInputMin(fixedNow);
    expect(min).toBe('2026-12-17');
    expect(isTomorrowOrLaterYmd('2026-12-16', fixedNow)).toBe(false);
    expect(isTomorrowOrLaterYmd('2026-12-17', fixedNow)).toBe(true);
    expect(isTomorrowOrLaterYmd('2026-12-25', fixedNow)).toBe(true);
  });
});
