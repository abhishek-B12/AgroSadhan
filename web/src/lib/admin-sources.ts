import { cookies } from 'next/headers';
import { apiFetch } from './api-client';
import {
  normalizeAdminOfficer,
  normalizeAdminProduct,
} from './admin-normalizers';
import { getSessionCookieName } from './env';
import {
  normalizeOfficerClaimSummary,
  normalizePendingAccount,
} from './officer-normalizers';
import type {
  AdminModerationProduct,
  AdminOfficerItem,
  AdminProductsResult,
} from './types/admin';
import type { CatalogProduct, CatalogScheme } from './types/catalog';
import type {
  OfficerClaimSummary,
  OfficerClaimsResult,
  OfficerPagination,
  PendingVerificationAccount,
} from './types/officer';
import type { SessionUser } from './types/session';

if (typeof window !== 'undefined') {
  throw new Error('src/lib/admin-sources.ts is server-side only.');
}

export async function getAdminServerSessionToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get(getSessionCookieName())?.value ?? '';
}

export async function fetchAllAdminProductsServer(
  token: string,
): Promise<AdminModerationProduct[]> {
  const first = await apiFetch<AdminProductsResult>(
    '/admin/products?status=all&page=1&limit=100',
    { token, cache: 'no-store' },
  );
  const items = (first.items ?? []).map(normalizeAdminProduct);
  const totalPages = Math.min(first.pagination?.totalPages ?? 1, 5);
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await apiFetch<AdminProductsResult>(
      `/admin/products?status=all&page=${page}&limit=100`,
      { token, cache: 'no-store' },
    );
    items.push(...(next.items ?? []).map(normalizeAdminProduct));
  }
  return items;
}

export async function fetchAllPublicProductsServer(
  token: string,
): Promise<CatalogProduct[]> {
  const first = await apiFetch<{
    items: CatalogProduct[];
    pagination: OfficerPagination;
  }>('/products?page=1&limit=100', { token, cache: 'no-store' });
  const items = [...(first.items ?? [])];
  const totalPages = Math.min(first.pagination?.totalPages ?? 1, 5);
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await apiFetch<{
      items: CatalogProduct[];
      pagination: OfficerPagination;
    }>(`/products?page=${page}&limit=100`, { token, cache: 'no-store' });
    items.push(...(next.items ?? []));
  }
  return items;
}

export async function fetchDiscoveredClaimsServer(
  token: string,
  schemes: CatalogScheme[],
): Promise<OfficerClaimSummary[]> {
  const municipalityIds = Array.from(
    new Set(schemes.map((s) => s.municipality.id).filter(Boolean)),
  );
  if (municipalityIds.length === 0) return [];
  const results = await Promise.allSettled(
    municipalityIds.map((id) =>
      apiFetch<OfficerClaimsResult>(
        `/officer/claims?municipalityId=${id}&page=1&limit=100`,
        { token, cache: 'no-store' },
      ),
    ),
  );
  const claims: OfficerClaimSummary[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') {
      claims.push(...(r.value.items ?? []).map(normalizeOfficerClaimSummary));
    }
  }
  return claims;
}

export async function loadAdminDirectorySources(token: string) {
  const [
    selfRes,
    officersRes,
    pendingRes,
    schemesRes,
    adminProductsRes,
    publicProductsRes,
  ] = await Promise.allSettled([
    apiFetch<SessionUser>('/users/me', { token, cache: 'no-store' }),
    apiFetch<AdminOfficerItem[]>('/admin/officers', {
      token,
      cache: 'no-store',
    }),
    apiFetch<PendingVerificationAccount[]>('/users/pending-verification', {
      token,
      cache: 'no-store',
    }),
    apiFetch<CatalogScheme[]>('/subsidies/schemes', {
      token,
      cache: 'no-store',
    }),
    fetchAllAdminProductsServer(token),
    fetchAllPublicProductsServer(token),
  ]);

  const selfAdmin = selfRes.status === 'fulfilled' ? selfRes.value : null;
  const officers =
    officersRes.status === 'fulfilled'
      ? (officersRes.value ?? []).map(normalizeAdminOfficer)
      : [];
  const pendingAccounts =
    pendingRes.status === 'fulfilled'
      ? (pendingRes.value ?? []).map(normalizePendingAccount)
      : [];
  const allSchemes =
    schemesRes.status === 'fulfilled' ? (schemesRes.value ?? []) : [];
  const adminProducts =
    adminProductsRes.status === 'fulfilled' ? adminProductsRes.value : [];
  const publicProducts =
    publicProductsRes.status === 'fulfilled' ? publicProductsRes.value : [];
  const claims = await fetchDiscoveredClaimsServer(token, allSchemes);

  return {
    selfAdmin,
    officers,
    pendingAccounts,
    allSchemes,
    claims,
    adminProducts,
    publicProducts,
  };
}
