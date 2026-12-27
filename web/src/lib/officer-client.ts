import { ApiError, apiFetch } from './api-client';
import { normalizeDocument, normalizeVoucher } from './farmer-normalizers';
import {
  VOUCHER_CODE_REGEX,
  isPhoneNotVerifiedError,
  normalizeOfficerClaimSummary,
  normalizeOfficerDashboard,
  normalizeOfficerPagination,
  normalizeOfficerScheme,
  normalizePendingAccount,
  normalizeSchemeApplication,
} from './officer-normalizers';
import { toNumber } from './numbers';
import type { ClaimVoucher, UserDocument } from './types/farmer';
import type {
  CreateSchemePayload,
  OfficerClaimsQuery,
  OfficerClaimsResult,
  OfficerDashboardStats,
  OfficerScheme,
  OfficerSchemeStatus,
  OfficerSchemesQuery,
  OfficerSchemesResult,
  OfficerVoucherLookupResult,
  PendingVerificationAccount,
  ReviewApplicationPayload,
  ReviewVerificationPayload,
  ReviewVerificationResult,
  SchemeApplicationItem,
} from './types/officer';

export { isPhoneNotVerifiedError };

function isValidPositiveInt(id: number | undefined): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id > 0;
}

export async function getOfficerDashboard(
  municipalityId?: number,
): Promise<OfficerDashboardStats> {
  const qs = isValidPositiveInt(municipalityId)
    ? `?municipalityId=${municipalityId}`
    : '';
  const raw = await apiFetch<OfficerDashboardStats>(`/officer/dashboard${qs}`, {
    cache: 'no-store',
  });
  return normalizeOfficerDashboard(raw);
}

export async function getOfficerSchemes(
  query: OfficerSchemesQuery = {},
): Promise<OfficerSchemesResult> {
  const page = isValidPositiveInt(query.page) ? query.page : 1;
  const limit = isValidPositiveInt(query.limit) ? query.limit : 12;
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (isValidPositiveInt(query.municipalityId)) {
    params.set('municipalityId', String(query.municipalityId));
  }
  if (query.status) {
    params.set('status', query.status);
  }
  const raw = await apiFetch<OfficerSchemesResult>(
    `/officer/schemes?${params.toString()}`,
    { cache: 'no-store' },
  );
  return {
    items: (raw.items ?? []).map(normalizeOfficerScheme),
    pagination: normalizeOfficerPagination(raw.pagination, page, limit),
  };
}

export async function getOfficerClaims(
  query: OfficerClaimsQuery = {},
): Promise<OfficerClaimsResult> {
  const page = isValidPositiveInt(query.page) ? query.page : 1;
  const limit = isValidPositiveInt(query.limit) ? query.limit : 12;
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (isValidPositiveInt(query.municipalityId)) {
    params.set('municipalityId', String(query.municipalityId));
  }
  if (query.status) {
    params.set('status', query.status);
  }
  if (isValidPositiveInt(query.schemeId)) {
    params.set('schemeId', String(query.schemeId));
  }
  if (query.search?.trim()) {
    params.set('search', query.search.trim());
  }
  const raw = await apiFetch<OfficerClaimsResult>(
    `/officer/claims?${params.toString()}`,
    { cache: 'no-store' },
  );
  return {
    items: (raw.items ?? []).map(normalizeOfficerClaimSummary),
    pagination: normalizeOfficerPagination(raw.pagination, page, limit),
  };
}

export async function getSchemeApplications(
  schemeId: number,
): Promise<SchemeApplicationItem[]> {
  const raw = await apiFetch<SchemeApplicationItem[]>(
    `/subsidies/schemes/${schemeId}/applications`,
    { cache: 'no-store' },
  );
  return (raw ?? []).map(normalizeSchemeApplication);
}

export async function reviewApplication(
  applicationId: number,
  payload: ReviewApplicationPayload,
): Promise<SchemeApplicationItem> {
  const raw = await apiFetch<SchemeApplicationItem>(
    `/subsidies/applications/${applicationId}/review`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
      cache: 'no-store',
    },
  );
  return normalizeSchemeApplication(raw);
}

export async function createScheme(
  payload: CreateSchemePayload,
): Promise<OfficerScheme> {
  const raw = await apiFetch<OfficerScheme>('/subsidies/schemes', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  return normalizeOfficerScheme(raw);
}

export async function updateSchemeStatus(
  schemeId: number,
  status: OfficerSchemeStatus,
): Promise<OfficerScheme> {
  const raw = await apiFetch<OfficerScheme>(
    `/subsidies/schemes/${schemeId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
      cache: 'no-store',
    },
  );
  return normalizeOfficerScheme(raw);
}

export async function getPendingVerifications(
  municipalityId?: number,
): Promise<PendingVerificationAccount[]> {
  const raw = await apiFetch<PendingVerificationAccount[]>(
    '/users/pending-verification',
    { cache: 'no-store' },
  );
  const normalized = (raw ?? []).map(normalizePendingAccount);
  return isValidPositiveInt(municipalityId)
    ? normalized.filter((acc) => acc.ward?.municipality?.id === municipalityId)
    : normalized;
}

export async function getUserDocuments(userId: number): Promise<UserDocument[]> {
  const raw = await apiFetch<UserDocument[]>(`/users/${userId}/documents`, {
    cache: 'no-store',
  });
  return (raw ?? []).map(normalizeDocument);
}

export async function reviewVerification(
  userId: number,
  payload: ReviewVerificationPayload,
): Promise<ReviewVerificationResult> {
  const raw = await apiFetch<ReviewVerificationResult>(
    `/users/${userId}/verification`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
      cache: 'no-store',
    },
  );
  return {
    ...raw,
    cancelledClaims: toNumber(raw.cancelledClaims),
  };
}

export async function collectVoucher(
  applicationId: number,
): Promise<ClaimVoucher> {
  const raw = await apiFetch<ClaimVoucher>(
    `/subsidies/applications/${applicationId}/collect`,
    {
      method: 'POST',
      cache: 'no-store',
    },
  );
  return normalizeVoucher(raw);
}

export async function updateScheme(
  schemeId: number,
  payload: Partial<CreateSchemePayload> & { standardPrice?: number | null; wardId?: number | null },
): Promise<OfficerScheme> {
  const raw = await apiFetch<OfficerScheme>(
    `/subsidies/schemes/${schemeId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
      cache: 'no-store',
    },
  );
  return normalizeOfficerScheme(raw);
}

export async function getVoucherByCode(
  rawCode: string,
): Promise<OfficerVoucherLookupResult> {
  const code = rawCode.trim().toUpperCase();
  if (!VOUCHER_CODE_REGEX.test(code)) {
    return { kind: 'invalid_format' };
  }

  try {
    const raw = await apiFetch<ClaimVoucher>(
      `/subsidies/vouchers/${encodeURIComponent(code)}`,
      { cache: 'no-store' },
    );
    return { kind: 'ok', voucher: normalizeVoucher(raw) };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 403) {
        return isPhoneNotVerifiedError(error)
          ? { kind: 'phone_unverified', message: error.message }
          : { kind: 'forbidden', message: error.message };
      }
      if (error.status === 400) {
        return { kind: 'not_approved', message: error.message };
      }
      if (error.status === 404) {
        return { kind: 'not_found', message: error.message };
      }
    }
    throw error;
  }
}
