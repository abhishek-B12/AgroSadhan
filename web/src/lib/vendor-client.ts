import { apiFetch } from './api-client';
import { toNumber } from './numbers';
import type {
  CreateVendorProductPayload,
  UpdateVendorProductPayload,
  UpdateVendorProfilePayload,
  VendorMyProductsResult,
  VendorProduct,
  VendorProfileDetails,
} from './types/vendor';
import {
  inspectImageMagicBytes,
  normalizeVendorProduct,
  parseVendorBlockedWriteError,
} from './vendor-normalizers';

export { inspectImageMagicBytes, parseVendorBlockedWriteError };

export async function getMyProductsClient(
  page = 1,
  limit = 12,
): Promise<VendorMyProductsResult> {
  const raw = await apiFetch<VendorMyProductsResult>(
    `/products/mine?page=${page}&limit=${limit}`,
    { cache: 'no-store' },
  );
  return {
    items: (raw.items ?? []).map(normalizeVendorProduct),
    pagination: {
      total: toNumber(raw.pagination?.total),
      page: toNumber(raw.pagination?.page, page),
      limit: toNumber(raw.pagination?.limit, limit),
      totalPages: toNumber(raw.pagination?.totalPages),
    },
  };
}

export async function createProduct(
  payload: CreateVendorProductPayload,
): Promise<VendorProduct> {
  const raw = await apiFetch<VendorProduct>('/products', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  return normalizeVendorProduct(raw);
}

export async function updateProduct(
  id: number,
  payload: UpdateVendorProductPayload,
): Promise<VendorProduct> {
  const raw = await apiFetch<VendorProduct>(`/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  return normalizeVendorProduct(raw);
}

export async function deleteProduct(
  id: number,
  options?: { keepalive?: boolean },
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/products/${id}`, {
    method: 'DELETE',
    cache: 'no-store',
    keepalive: options?.keepalive,
  });
}

export async function uploadProductImage(
  id: number,
  file: File,
): Promise<{ id: number; imageUrl: string | null }> {
  const formData = new FormData();
  formData.set('file', file);

  return apiFetch<{ id: number; imageUrl: string | null }>(
    `/products/${id}/image`,
    {
      method: 'POST',
      body: formData,
      cache: 'no-store',
    },
  );
}

export async function updateVendorProfile(
  payload: UpdateVendorProfilePayload,
): Promise<VendorProfileDetails> {
  return apiFetch<VendorProfileDetails>('/vendors/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
}
