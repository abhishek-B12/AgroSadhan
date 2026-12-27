import { apiFetch } from './api-client';
import {
  normalizeAdminCategory,
  normalizeAdminInvite,
  normalizeAdminOfficer,
  normalizeAdminProduct,
  normalizeAdminRemoveFlaggedResult,
  normalizeAdminRevokeResult,
  normalizeAdminSetWardResult,
} from './admin-normalizers';
import { normalizeOfficerPagination } from './officer-normalizers';
import type {
  AdminCategory,
  AdminModerationProduct,
  AdminOfficerInvite,
  AdminOfficerItem,
  AdminProductsQuery,
  AdminProductsResult,
  AdminRemoveFlaggedResult,
  AdminRevokeResult,
  AdminSetWardResult,
  CreateCategoryPayload,
  CreateOfficerInvitePayload,
  CreateOfficerInviteResult,
  RevokeOfficerInviteResult,
  UpdateCategoryPayload,
} from './types/admin';

function isValidPositiveInt(id: number | undefined): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id > 0;
}

export async function getAdminOfficersClient(): Promise<AdminOfficerItem[]> {
  const raw = await apiFetch<AdminOfficerItem[]>('/admin/officers', {
    cache: 'no-store',
  });
  return (raw ?? []).map(normalizeAdminOfficer);
}

export async function getAdminOfficerInvitesClient(): Promise<
  AdminOfficerInvite[]
> {
  const raw = await apiFetch<AdminOfficerInvite[]>('/admin/officer-invites', {
    cache: 'no-store',
  });
  return (raw ?? []).map(normalizeAdminInvite);
}

export async function createOfficerInvite(
  payload: CreateOfficerInvitePayload,
): Promise<CreateOfficerInviteResult> {
  return apiFetch<CreateOfficerInviteResult>('/admin/officer-invites', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
}

export async function revokeOfficerInvite(
  inviteId: number,
): Promise<RevokeOfficerInviteResult> {
  return apiFetch<RevokeOfficerInviteResult>(
    `/admin/officer-invites/${inviteId}`,
    { method: 'DELETE', cache: 'no-store' },
  );
}

export async function adminSetUserWard(
  userId: number,
  wardId: number,
): Promise<AdminSetWardResult> {
  const raw = await apiFetch<AdminSetWardResult>(`/users/${userId}/ward`, {
    method: 'PATCH',
    body: JSON.stringify({ wardId }),
    cache: 'no-store',
  });
  return normalizeAdminSetWardResult(raw);
}

export async function adminRevokeUserVerification(
  userId: number,
  reason: string,
): Promise<AdminRevokeResult> {
  const raw = await apiFetch<AdminRevokeResult>(
    `/users/${userId}/revoke-verification`,
    {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
      cache: 'no-store',
    },
  );
  return normalizeAdminRevokeResult(raw);
}

export async function getAdminCategoriesClient(): Promise<AdminCategory[]> {
  const raw = await apiFetch<AdminCategory[]>('/categories', {
    cache: 'no-store',
  });
  return (raw ?? []).map(normalizeAdminCategory);
}

export async function createAdminCategory(
  payload: CreateCategoryPayload,
): Promise<AdminCategory> {
  const body: CreateCategoryPayload = { name: payload.name.trim() };
  if (payload.description && payload.description.trim()) {
    body.description = payload.description.trim();
  }
  if (payload.icon && payload.icon.trim()) {
    body.icon = payload.icon.trim();
  }
  const raw = await apiFetch<AdminCategory>('/admin/categories', {
    method: 'POST',
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  return normalizeAdminCategory(raw);
}

export async function updateAdminCategory(
  categoryId: number,
  payload: UpdateCategoryPayload,
): Promise<AdminCategory> {
  const body: UpdateCategoryPayload = {};
  if (payload.name !== undefined) {
    body.name = payload.name.trim();
  }
  if (payload.description !== undefined) {
    body.description = payload.description.trim();
  }
  if (payload.icon && payload.icon.trim()) {
    body.icon = payload.icon.trim();
  }
  const raw = await apiFetch<AdminCategory>(`/admin/categories/${categoryId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  return normalizeAdminCategory(raw);
}

export async function deleteAdminCategory(
  categoryId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/admin/categories/${categoryId}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
}

export async function getAdminProductsClient(
  query: AdminProductsQuery = {},
): Promise<AdminProductsResult> {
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
    { cache: 'no-store' },
  );
  return {
    items: (raw.items ?? []).map(normalizeAdminProduct),
    pagination: normalizeOfficerPagination(raw.pagination, page, limit),
  };
}

export async function flagAdminProduct(
  productId: number,
  reason: string,
): Promise<AdminModerationProduct> {
  const raw = await apiFetch<AdminModerationProduct>(
    `/admin/products/${productId}/flag`,
    {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
      cache: 'no-store',
    },
  );
  return normalizeAdminProduct(raw);
}

export async function unflagAdminProduct(
  productId: number,
): Promise<AdminModerationProduct> {
  const raw = await apiFetch<AdminModerationProduct>(
    `/admin/products/${productId}/unflag`,
    { method: 'PATCH', cache: 'no-store' },
  );
  return normalizeAdminProduct(raw);
}

export async function deleteAdminProduct(
  productId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/admin/products/${productId}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
}

export async function removeVendorFlaggedProducts(
  vendorUserId: number,
): Promise<AdminRemoveFlaggedResult> {
  const raw = await apiFetch<AdminRemoveFlaggedResult>(
    `/admin/vendors/${vendorUserId}/flagged-products`,
    { method: 'DELETE', cache: 'no-store' },
  );
  return normalizeAdminRemoveFlaggedResult(raw);
}
