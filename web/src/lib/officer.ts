import { cookies } from 'next/headers';
import { ApiError, apiFetch } from './api-client';
import { getSessionCookieName } from './env';
import { normalizeDocument, normalizeVoucher } from './farmer-normalizers';
import {
  VOUCHER_CODE_REGEX,
  isPhoneNotVerifiedError,
  mapOfficerErrorToLoadResult,
  normalizeOfficerClaimSummary,
  normalizeOfficerDashboard,
  normalizeOfficerPagination,
  normalizeOfficerScheme,
  normalizePendingAccount,
  normalizeSchemeApplication,
} from './officer-normalizers';
import type { ClaimVoucher, UserDocument } from './types/farmer';
import type {
  OfficerClaimsQuery,
  OfficerClaimsResult,
  OfficerDashboardStats,
  OfficerLoadResult,
  OfficerSchemesQuery,
  OfficerSchemesResult,
  OfficerVoucherLookupResult,
  PendingVerificationAccount,
  SchemeApplicationItem,
} from './types/officer';

export {
  resolveOfficerMunicipalityContext,
  type OfficerMunicipalityContext,
} from './officer-context';

if (typeof window !== 'undefined') {
  throw new Error('src/lib/officer.ts is server-side only.');
}

async function getServerSessionToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get(getSessionCookieName())?.value ?? '';
}

function isValidPositiveInt(id: number | undefined): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id > 0;
}

export async function getOfficerDashboard(
  municipalityId?: number,
): Promise<OfficerLoadResult<OfficerDashboardStats>> {
  const token = await getServerSessionToken();
  const params = new URLSearchParams();
  if (isValidPositiveInt(municipalityId)) {
    params.set('municipalityId', String(municipalityId));
  }
  const qs = params.toString();

  try {
    const raw = await apiFetch<OfficerDashboardStats>(
      qs ? `/officer/dashboard?${qs}` : '/officer/dashboard',
      { token, cache: 'no-store' },
    );
    return { kind: 'ok', data: normalizeOfficerDashboard(raw) };
  } catch (error) {
    return mapOfficerErrorToLoadResult(error);
  }
}

export async function getOfficerSchemes(
  query: OfficerSchemesQuery = {},
): Promise<OfficerLoadResult<OfficerSchemesResult>> {
  const token = await getServerSessionToken();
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

  try {
    const raw = await apiFetch<OfficerSchemesResult>(
      `/officer/schemes?${params.toString()}`,
      { token, cache: 'no-store' },
    );
    return {
      kind: 'ok',
      data: {
        items: (raw.items ?? []).map(normalizeOfficerScheme),
        pagination: normalizeOfficerPagination(raw.pagination, page, limit),
      },
    };
  } catch (error) {
    return mapOfficerErrorToLoadResult(error);
  }
}

export async function getOfficerClaims(
  query: OfficerClaimsQuery = {},
): Promise<OfficerLoadResult<OfficerClaimsResult>> {
  const token = await getServerSessionToken();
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

  try {
    const raw = await apiFetch<OfficerClaimsResult>(
      `/officer/claims?${params.toString()}`,
      { token, cache: 'no-store' },
    );
    return {
      kind: 'ok',
      data: {
        items: (raw.items ?? []).map(normalizeOfficerClaimSummary),
        pagination: normalizeOfficerPagination(raw.pagination, page, limit),
      },
    };
  } catch (error) {
    return mapOfficerErrorToLoadResult(error);
  }
}

export async function getSchemeApplications(
  schemeId: number,
): Promise<OfficerLoadResult<SchemeApplicationItem[]>> {
  if (!isValidPositiveInt(schemeId)) {
    return { kind: 'not_found', message: 'Invalid scheme identifier.' };
  }
  const token = await getServerSessionToken();
  try {
    const raw = await apiFetch<SchemeApplicationItem[]>(
      `/subsidies/schemes/${schemeId}/applications`,
      { token, cache: 'no-store' },
    );
    return {
      kind: 'ok',
      data: (raw ?? []).map(normalizeSchemeApplication),
    };
  } catch (error) {
    return mapOfficerErrorToLoadResult(error);
  }
}

export async function getPendingVerifications(
  municipalityId?: number,
): Promise<OfficerLoadResult<PendingVerificationAccount[]>> {
  const token = await getServerSessionToken();
  try {
    const qs = isValidPositiveInt(municipalityId)
      ? `?municipalityId=${municipalityId}`
      : '';
    const raw = await apiFetch<PendingVerificationAccount[]>(
      `/users/pending-verification${qs}`,
      { token, cache: 'no-store' },
    );
    const normalized = (raw ?? []).map(normalizePendingAccount);
    return { kind: 'ok', data: normalized };
  } catch (error) {
    return mapOfficerErrorToLoadResult(error);
  }
}

export async function getRejectedVerifications(
  municipalityId?: number,
): Promise<OfficerLoadResult<PendingVerificationAccount[]>> {
  const token = await getServerSessionToken();
  try {
    const qs = isValidPositiveInt(municipalityId)
      ? `?municipalityId=${municipalityId}`
      : '';
    const raw = await apiFetch<PendingVerificationAccount[]>(
      `/users/rejected-verification${qs}`,
      { token, cache: 'no-store' },
    );
    const normalized = (raw ?? []).map(normalizePendingAccount);
    return { kind: 'ok', data: normalized };
  } catch (error) {
    return mapOfficerErrorToLoadResult(error);
  }
}

export async function getUserDocuments(
  userId: number,
): Promise<OfficerLoadResult<UserDocument[]>> {
  if (!isValidPositiveInt(userId)) {
    return { kind: 'not_found', message: 'Invalid user identifier.' };
  }
  const token = await getServerSessionToken();
  try {
    const raw = await apiFetch<UserDocument[]>(
      `/users/${userId}/documents`,
      { token, cache: 'no-store' },
    );
    return { kind: 'ok', data: (raw ?? []).map(normalizeDocument) };
  } catch (error) {
    return mapOfficerErrorToLoadResult(error);
  }
}

export async function getVoucherByCode(
  rawCode: string,
): Promise<OfficerVoucherLookupResult> {
  const code = rawCode.trim().toUpperCase();
  if (!VOUCHER_CODE_REGEX.test(code)) {
    return { kind: 'invalid_format' };
  }

  const token = await getServerSessionToken();
  try {
    const raw = await apiFetch<ClaimVoucher>(
      `/subsidies/vouchers/${encodeURIComponent(code)}`,
      { token, cache: 'no-store' },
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
