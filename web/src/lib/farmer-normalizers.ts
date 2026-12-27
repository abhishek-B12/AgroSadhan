import { toNullableNumber, toNumber } from './numbers';
import type {
  ClaimVoucher,
  FarmerClaim,
  FarmerClaimScheme,
  UserDocument,
} from './types/farmer';

export function normalizeClaimScheme(
  raw: FarmerClaimScheme,
): FarmerClaimScheme {
  return {
    ...raw,
    subsidyPercentage: toNumber(raw.subsidyPercentage),
    maxAmount: toNumber(raw.maxAmount),
    standardPrice: toNullableNumber(raw.standardPrice),
    totalQuota: toNumber(raw.totalQuota),
    remainingQuota: toNumber(raw.remainingQuota),
    perFarmerLimit: toNumber(raw.perFarmerLimit, 1),
  };
}

export function normalizeClaim(raw: FarmerClaim): FarmerClaim {
  return {
    ...raw,
    requestedUnits: toNumber(raw.requestedUnits, 1),
    scheme: normalizeClaimScheme(raw.scheme),
  };
}

export function normalizeVoucher(raw: ClaimVoucher): ClaimVoucher {
  return {
    ...raw,
    applicationId: raw.applicationId ? toNumber(raw.applicationId) : undefined,
    collected: Boolean(raw.collected),
    collectedAt: raw.collectedAt ?? null,
    collectedByName: raw.collectedByName ?? null,
    collectedByPost: raw.collectedByPost ?? null,
    requestedUnits: toNumber(raw.requestedUnits, 1),
    standardPrice: toNullableNumber(raw.standardPrice),
    subsidyPercentage: toNumber(raw.subsidyPercentage),
    grantPerUnit: toNullableNumber(raw.grantPerUnit),
    farmerPayPerUnit: toNullableNumber(raw.farmerPayPerUnit),
    totalGrant: toNullableNumber(raw.totalGrant),
    totalFarmerPay: toNullableNumber(raw.totalFarmerPay),
  };
}

export function normalizeDocument(raw: UserDocument): UserDocument {
  return {
    ...raw,
    sizeBytes: toNumber(raw.sizeBytes),
  };
}
