import { cookies } from 'next/headers';
import { ApiError, apiFetch } from './api-client';
import { getSessionCookieName } from './env';
import { toNumber } from './numbers';
import type {
  VendorDashboardData,
  VendorMyProductsResult,
  VendorProduct,
  VendorProfileDetails,
} from './types/vendor';
import {
  normalizeVendorDashboard,
  normalizeVendorProduct,
} from './vendor-normalizers';

if (typeof window !== 'undefined') {
  throw new Error('src/lib/vendor.ts is server-side only.');
}

async function getServerSessionToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get(getSessionCookieName())?.value ?? '';
}

function isValidPositiveInt(id: number): boolean {
  return Number.isInteger(id) && id > 0;
}

export async function getVendorDashboard(): Promise<VendorDashboardData> {
  const token = await getServerSessionToken();
  const raw = await apiFetch<VendorDashboardData>('/vendors/dashboard', {
    token,
    cache: 'no-store',
  });
  return normalizeVendorDashboard(raw);
}

export async function getVendorProfile(): Promise<VendorProfileDetails> {
  const token = await getServerSessionToken();
  return apiFetch<VendorProfileDetails>('/vendors/profile', {
    token,
    cache: 'no-store',
  });
}

export async function getMyProducts(
  page = 1,
  limit = 12,
): Promise<VendorMyProductsResult> {
  const token = await getServerSessionToken();
  const safePage = isValidPositiveInt(page) ? page : 1;
  const safeLimit = isValidPositiveInt(limit) ? limit : 12;

  const raw = await apiFetch<VendorMyProductsResult>(
    `/products/mine?page=${safePage}&limit=${safeLimit}`,
    { token, cache: 'no-store' },
  );

  return {
    items: (raw.items ?? []).map(normalizeVendorProduct),
    pagination: {
      total: toNumber(raw.pagination?.total),
      page: toNumber(raw.pagination?.page, safePage),
      limit: toNumber(raw.pagination?.limit, safeLimit),
      totalPages: toNumber(raw.pagination?.totalPages),
    },
  };
}

/**
 * Resolves one vendor product by paging GET /products/mine (limit 50) until found.
 */
export async function getMyProduct(id: number): Promise<VendorProduct | null> {
  if (!isValidPositiveInt(id)) {
    return null;
  }

  let page = 1;
  while (true) {
    try {
      const res = await getMyProducts(page, 50);
      const match = res.items.find((item) => item.id === id);
      if (match) {
        return match;
      }
      if (page >= res.pagination.totalPages || res.items.length === 0) {
        return null;
      }
      page += 1;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return null;
      }
      throw error;
    }
  }
}

export async function getFlaggedProductsCount(): Promise<number> {
  let page = 1;
  let flagged = 0;

  while (true) {
    const res = await getMyProducts(page, 100);
    flagged += res.items.filter((item) => item.isFlagged).length;
    if (page >= res.pagination.totalPages || res.items.length === 0) {
      return flagged;
    }
    page += 1;
  }
}
