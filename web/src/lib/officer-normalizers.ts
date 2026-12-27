import { ApiError } from './api-client';
import { normalizeDigits } from './formatters';
import { toNullableNumber, toNumber } from './numbers';
import type { UserDocument } from './types/farmer';
import type {
  CreateSchemePayload,
  OfficerClaimSummary,
  OfficerDashboardStats,
  OfficerLoadResult,
  OfficerPagination,
  OfficerScheme,
  PendingVerificationAccount,
  SchemeApplicationItem,
} from './types/officer';
import type { CreateSchemeFormValues } from './validation/officer';

const PHONE_NOT_VERIFIED_FRAGMENT = 'phone number is not verified';
export const VOUCHER_CODE_REGEX = /^AG-SUB-\d{4}-\d{5}$/;

export function isPhoneNotVerifiedError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 403 &&
    error.message.toLowerCase().includes(PHONE_NOT_VERIFIED_FRAGMENT)
  );
}

export function mapOfficerErrorToLoadResult<T>(
  error: unknown,
): OfficerLoadResult<T> {
  if (error instanceof ApiError) {
    if (error.status === 403) {
      return isPhoneNotVerifiedError(error)
        ? { kind: 'phone_unverified', message: error.message }
        : { kind: 'forbidden', message: error.message };
    }
    if (error.status === 404) {
      return { kind: 'not_found', message: error.message };
    }
    if (error.status === 400) {
      return { kind: 'bad_request', message: error.message };
    }
  }
  throw error;
}

export function normalizeOfficerDashboard(
  raw: OfficerDashboardStats,
): OfficerDashboardStats {
  return {
    municipalityId: toNumber(raw.municipalityId),
    activeSchemes: toNumber(raw.activeSchemes),
    totalQuotaOfActiveSchemes: toNumber(raw.totalQuotaOfActiveSchemes),
    remainingQuotaOfActiveSchemes: toNumber(raw.remainingQuotaOfActiveSchemes),
    pendingClaims: toNumber(raw.pendingClaims),
    approvedClaims: toNumber(raw.approvedClaims),
    rejectedClaims: toNumber(raw.rejectedClaims),
    pendingVerifications: toNumber(raw.pendingVerifications),
  };
}

export function normalizeOfficerScheme(raw: OfficerScheme): OfficerScheme {
  return {
    ...raw,
    totalQuota: toNumber(raw.totalQuota),
    remainingQuota: toNumber(raw.remainingQuota),
    perFarmerLimit: toNumber(raw.perFarmerLimit, 1),
    subsidyPercentage: toNumber(raw.subsidyPercentage),
    maxAmount: toNumber(raw.maxAmount),
    standardPrice: toNullableNumber(raw.standardPrice),
    pendingClaimsCount: toNumber(raw.pendingClaimsCount),
  };
}

export function normalizeOfficerPagination(
  raw: Partial<OfficerPagination> | undefined,
  fallbackPage: number,
  fallbackLimit: number,
): OfficerPagination {
  return {
    total: toNumber(raw?.total),
    page: toNumber(raw?.page, fallbackPage),
    limit: toNumber(raw?.limit, fallbackLimit),
    totalPages: toNumber(raw?.totalPages),
  };
}

export function normalizeOfficerClaimSummary(
  raw: OfficerClaimSummary,
): OfficerClaimSummary {
  return {
    ...raw,
    requestedUnits: toNumber(raw.requestedUnits, 1),
  };
}

export function normalizeSchemeApplication(
  raw: SchemeApplicationItem,
): SchemeApplicationItem {
  return {
    ...raw,
    requestedUnits: toNumber(raw.requestedUnits, 1),
  };
}

export function normalizePendingAccount(
  raw: PendingVerificationAccount,
): PendingVerificationAccount {
  return {
    ...raw,
    citizenshipNumber: raw.citizenshipNumber ?? null,
    ward: raw.ward ?? null,
    vendorProfile: raw.vendorProfile ?? null,
  };
}

/**
 * Formats an approved application voucher code matching API rule:
 * AG-SUB-<year of appliedDate>-<id zero-padded to 5 digits>.
 */
export function buildVoucherCode(claimId: number, appliedDate: string): string {
  const parsed = new Date(appliedDate);
  const year = Number.isNaN(parsed.getTime())
    ? new Date().getFullYear()
    : parsed.getFullYear();
  return `AG-SUB-${year}-${String(claimId).padStart(5, '0')}`;
}

export interface RequiredDocumentsCheck {
  complete: boolean;
  missingTypes: Array<'CITIZENSHIP' | 'LAND_CERTIFICATE' | 'BUSINESS_REGISTRATION'>;
}

export function checkRequiredAccountDocuments(
  role: 'FARMER' | 'VENDOR',
  docs: ReadonlyArray<UserDocument>,
): RequiredDocumentsCheck {
  const types = new Set(docs.map((doc) => doc.type));
  if (role === 'VENDOR') {
    const missingTypes: RequiredDocumentsCheck['missingTypes'] = types.has(
      'BUSINESS_REGISTRATION',
    )
      ? []
      : ['BUSINESS_REGISTRATION'];
    return { complete: missingTypes.length === 0, missingTypes };
  }

  const missingTypes: RequiredDocumentsCheck['missingTypes'] = [];
  if (!types.has('CITIZENSHIP')) {
    missingTypes.push('CITIZENSHIP');
  }
  if (!types.has('LAND_CERTIFICATE')) {
    missingTypes.push('LAND_CERTIFICATE');
  }
  return { complete: missingTypes.length === 0, missingTypes };
}

export interface SchemeLivePreview {
  hasBenchmark: boolean;
  grantPerUnit: number | null;
  farmerPayPerUnit: number | null;
}

function roundMoney2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateSchemePreview(params: {
  subsidyPercentage?: number | null;
  maxAmount?: number | null;
  standardPrice?: number | null;
}): SchemeLivePreview {
  const price =
    typeof params.standardPrice === 'number' &&
    Number.isFinite(params.standardPrice) &&
    params.standardPrice > 0
      ? params.standardPrice
      : null;

  if (price === null) {
    return { hasBenchmark: false, grantPerUnit: null, farmerPayPerUnit: null };
  }

  const pct =
    typeof params.subsidyPercentage === 'number' &&
    Number.isFinite(params.subsidyPercentage) &&
    params.subsidyPercentage > 0
      ? params.subsidyPercentage
      : 0;
  const maxAmt =
    typeof params.maxAmount === 'number' &&
    Number.isFinite(params.maxAmount) &&
    params.maxAmount > 0
      ? params.maxAmount
      : Number.POSITIVE_INFINITY;

  const rawGrant = roundMoney2((price * pct) / 100);
  const grantPerUnit = roundMoney2(Math.min(rawGrant, maxAmt));
  const farmerPayPerUnit = roundMoney2(Math.max(0, price - grantPerUnit));

  return {
    hasBenchmark: true,
    grantPerUnit,
    farmerPayPerUnit,
  };
}

export function parseOptionalSchemeNumber(raw: string): number | null {
  const trimmed = normalizeDigits(raw).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function buildCreateSchemePayload(
  values: CreateSchemeFormValues,
): CreateSchemePayload {
  const pct = parseOptionalSchemeNumber(values.subsidyPercentage) ?? 0;
  const maxAmt = parseOptionalSchemeNumber(values.maxAmount) ?? 0;
  const stdPrice = parseOptionalSchemeNumber(values.standardPrice);
  const totalQuota = Number.parseInt(normalizeDigits(values.totalQuota), 10);
  const perLimit = values.perFarmerLimit.trim()
    ? Number.parseInt(normalizeDigits(values.perFarmerLimit), 10)
    : 1;
  const parsedWard = values.wardId
    ? Number.parseInt(values.wardId, 10)
    : undefined;

  return {
    title: values.title.trim(),
    description: values.description.trim(),
    municipalityId: Number(values.municipalityId),
    ...(parsedWard ? { wardId: parsedWard } : {}),
    categoryId: Number(values.categoryId),
    unitId: Number(values.unitId),
    subsidyPercentage: pct,
    maxAmount: maxAmt,
    ...(stdPrice !== null ? { standardPrice: stdPrice } : {}),
    totalQuota,
    perFarmerLimit: perLimit,
    fiscalYear: values.fiscalYear.trim(),
    deadline: `${values.deadline}T23:59:59+05:45`,
    status: values.status,
  };
}
