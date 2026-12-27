import { apiFetch } from './api-client';
import {
  mergeAdminUsersDirectory,
  mergeAdminVendorsDirectory,
  normalizeAdminCategory,
  normalizeAdminInvite,
  normalizeAdminOfficer,
  normalizeAdminProduct,
} from './admin-normalizers';
import {
  fetchAllAdminProductsServer,
  fetchAllPublicProductsServer,
  getAdminServerSessionToken,
  loadAdminDirectorySources,
} from './admin-sources';
import { isDemoModeEnabled } from './env';
import {
  normalizeOfficerPagination,
  normalizePendingAccount,
} from './officer-normalizers';
import type {
  AdminCategory,
  AdminOfficerInvite,
  AdminOfficerItem,
  AdminOverviewStats,
  AdminProductsQuery,
  AdminProductsResult,
  AdminUserSummary,
  AdminVendorSummary,
} from './types/admin';
import type { PendingVerificationAccount } from './types/officer';

if (typeof window !== 'undefined') {
  throw new Error('src/lib/admin.ts is server-side only.');
}

function isValidPositiveInt(id: number | undefined): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id > 0;
}

export async function getAdminOverviewData(): Promise<{
  stats: AdminOverviewStats;
  categoriesCount: number;
  openInvitesCount: number;
}> {
  const token = await getAdminServerSessionToken();
  const [sources, flaggedRes, totalProdRes, categoriesRes, invitesRes] =
    await Promise.all([
      loadAdminDirectorySources(token),
      apiFetch<AdminProductsResult>('/admin/products?status=flagged&limit=1', {
        token,
        cache: 'no-store',
      }).catch(() => null),
      apiFetch<AdminProductsResult>('/admin/products?status=all&limit=1', {
        token,
        cache: 'no-store',
      }).catch(() => null),
      apiFetch<AdminCategory[]>('/categories', {
        token,
        cache: 'no-store',
      }).catch(() => []),
      apiFetch<AdminOfficerInvite[]>('/admin/officer-invites', {
        token,
        cache: 'no-store',
      }).catch(() => []),
    ]);

  const users = mergeAdminUsersDirectory(sources);
  const vendors = mergeAdminVendorsDirectory(sources);
  const activeSchemes = sources.allSchemes.filter(
    (s) => s.status === 'ACTIVE',
  ).length;
  const flaggedProducts =
    flaggedRes?.pagination?.total ??
    sources.adminProducts.filter((p) => p.isFlagged).length;
  const totalProducts =
    totalProdRes?.pagination?.total ?? sources.adminProducts.length;
  const openInvitesCount = (invitesRes ?? []).filter(
    (inv) => inv.status === 'pending',
  ).length;

  return {
    stats: {
      officersCount: sources.officers.length,
      discoveredFarmers: users.filter((u) => u.role === 'FARMER').length,
      discoveredVendors: vendors.length,
      discoveredAdmins: users.filter((u) => u.role === 'ADMIN').length,
      pendingVerifications: sources.pendingAccounts.length,
      activeSchemes,
      totalProducts,
      flaggedProducts,
    },
    categoriesCount: (categoriesRes ?? []).length,
    openInvitesCount,
  };
}

export async function getAdminUsersDirectory(): Promise<AdminUserSummary[]> {
  const token = await getAdminServerSessionToken();
  const sources = await loadAdminDirectorySources(token);
  return mergeAdminUsersDirectory(sources);
}

export async function getAdminOfficersData(): Promise<{
  officers: AdminOfficerItem[];
  invites: AdminOfficerInvite[];
  demoMode: boolean;
}> {
  const token = await getAdminServerSessionToken();
  const [rawOfficers, rawInvites] = await Promise.all([
    apiFetch<AdminOfficerItem[]>('/admin/officers', {
      token,
      cache: 'no-store',
    }),
    apiFetch<AdminOfficerInvite[]>('/admin/officer-invites', {
      token,
      cache: 'no-store',
    }),
  ]);
  return {
    officers: (rawOfficers ?? []).map(normalizeAdminOfficer),
    invites: (rawInvites ?? []).map(normalizeAdminInvite),
    demoMode: isDemoModeEnabled(),
  };
}

export async function getAdminVendorsDirectory(): Promise<
  AdminVendorSummary[]
> {
  const token = await getAdminServerSessionToken();
  const [pendingRes, adminProductsRes, publicProductsRes] =
    await Promise.allSettled([
      apiFetch<PendingVerificationAccount[]>('/users/pending-verification', {
        token,
        cache: 'no-store',
      }),
      fetchAllAdminProductsServer(token),
      fetchAllPublicProductsServer(token),
    ]);

  return mergeAdminVendorsDirectory({
    pendingAccounts:
      pendingRes.status === 'fulfilled'
        ? (pendingRes.value ?? []).map(normalizePendingAccount)
        : [],
    adminProducts:
      adminProductsRes.status === 'fulfilled' ? adminProductsRes.value : [],
    publicProducts:
      publicProductsRes.status === 'fulfilled' ? publicProductsRes.value : [],
  });
}

export async function getAdminProducts(
  query: AdminProductsQuery = {},
): Promise<AdminProductsResult> {
  const token = await getAdminServerSessionToken();
  const page = isValidPositiveInt(query.page) ? query.page : 1;
  const limit = isValidPositiveInt(query.limit) ? query.limit : 12;
  const params = new URLSearchParams({
    status: query.status ?? 'all',
    page: String(page),
    limit: String(limit),
  });
  if (query.search?.trim()) {
    params.set('search', query.search.trim());
  }
  if (isValidPositiveInt(query.vendorUserId)) {
    params.set('vendorUserId', String(query.vendorUserId));
  }
  const raw = await apiFetch<AdminProductsResult>(
    `/admin/products?${params.toString()}`,
    { token, cache: 'no-store' },
  );
  return {
    items: (raw.items ?? []).map(normalizeAdminProduct),
    pagination: normalizeOfficerPagination(raw.pagination, page, limit),
  };
}

export async function getAdminVendorDetail(
  vendorUserId: number,
  page = 1,
): Promise<{
  vendor: AdminVendorSummary | null;
  productsResult: AdminProductsResult;
}> {
  const [vendors, productsResult] = await Promise.all([
    getAdminVendorsDirectory(),
    getAdminProducts({ vendorUserId, status: 'all', page, limit: 12 }),
  ]);
  const vendor = vendors.find((v) => v.userId === vendorUserId) ?? null;
  return { vendor, productsResult };
}

export async function getAdminCategoriesList(): Promise<AdminCategory[]> {
  const token = await getAdminServerSessionToken();
  const raw = await apiFetch<AdminCategory[]>('/categories', {
    token,
    cache: 'no-store',
  });
  return (raw ?? []).map(normalizeAdminCategory);
}
