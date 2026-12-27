import { cache } from 'react';
import { ApiError, apiFetch } from './api-client';
import { toNullableNumber, toNumber } from './numbers';
import type {
  CatalogCategory,
  CatalogMunicipality,
  CatalogProduct,
  CatalogProductsResult,
  CatalogScheme,
  CatalogSubsidyEstimatesResult,
  CatalogUnit,
  CatalogWard,
  ProductQuery,
  SchemeQuery,
} from './types/catalog';

export { toNullableNumber, toNumber } from './numbers';

export type {
  CatalogCategory,
  CatalogMunicipality,
  CatalogPagination,
  CatalogProduct,
  CatalogProductsResult,
  CatalogScheme,
  CatalogSubsidyEstimate,
  CatalogSubsidyEstimatesResult,
  CatalogUnit,
  CatalogVendorWard,
  CatalogWard,
  ProductQuery,
  SchemeQuery,
  SchemeStatus,
} from './types/catalog';

if (typeof window !== 'undefined') {
  throw new Error('src/lib/catalog.ts is server-side only.');
}

function normalizeProduct(raw: CatalogProduct): CatalogProduct {
  return {
    ...raw,
    price: toNumber(raw.price),
    discountPercent: toNumber(raw.discountPercent),
    stockQuantity: toNumber(raw.stockQuantity),
  };
}

function normalizeScheme(raw: CatalogScheme): CatalogScheme {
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

function isValidPositiveInt(id: number): boolean {
  return Number.isInteger(id) && id > 0;
}

async function fetchNullable<T>(
  path: string,
  revalidateOrNoStore: {
    next?: { revalidate: number; tags?: string[] };
    cache?: RequestCache;
  },
): Promise<T | null> {
  try {
    return await apiFetch<T>(path, revalidateOrNoStore);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function getCategories(): Promise<CatalogCategory[]> {
  return apiFetch<CatalogCategory[]>('/categories', {
    next: { revalidate: 60, tags: ['categories'] },
  });
}

export async function getUnits(): Promise<CatalogUnit[]> {
  return apiFetch<CatalogUnit[]>('/units', {
    next: { revalidate: 300 },
  });
}

export async function getProducts(
  query: ProductQuery = {},
): Promise<CatalogProductsResult> {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.categoryId && isValidPositiveInt(query.categoryId)) {
    params.set('categoryId', String(query.categoryId));
  }
  if (query.categorySlug) params.set('categorySlug', query.categorySlug);
  if (query.minPrice !== undefined && query.minPrice > 0) {
    params.set('minPrice', String(query.minPrice));
  }
  if (query.maxPrice !== undefined && query.maxPrice > 0) {
    params.set('maxPrice', String(query.maxPrice));
  }
  if (query.municipalityId && isValidPositiveInt(query.municipalityId)) {
    params.set('municipalityId', String(query.municipalityId));
  }
  if (query.wardId && isValidPositiveInt(query.wardId)) {
    params.set('wardId', String(query.wardId));
  }
  if (query.subsidyAvailable) params.set('subsidyAvailable', 'true');
  if (query.page && isValidPositiveInt(query.page)) {
    params.set('page', String(query.page));
  }
  params.set(
    'limit',
    String(query.limit && isValidPositiveInt(query.limit) ? query.limit : 12),
  );

  const res = await apiFetch<CatalogProductsResult>(
    `/products?${params.toString()}`,
    { next: { revalidate: 60, tags: ['products'] } },
  );
  return {
    items: (res.items ?? []).map(normalizeProduct),
    pagination: {
      total: toNumber(res.pagination?.total),
      page: toNumber(res.pagination?.page, 1),
      limit: toNumber(res.pagination?.limit, 12),
      totalPages: toNumber(res.pagination?.totalPages),
    },
  };
}

export async function getProduct(id: number): Promise<CatalogProduct | null> {
  if (!isValidPositiveInt(id)) return null;
  const raw = await fetchNullable<CatalogProduct>(`/products/${id}`, {
    next: { revalidate: 60, tags: ['products', `product-${id}`] },
  });
  return raw ? normalizeProduct(raw) : null;
}

export const getCachedProduct = cache(
  async (id: number): Promise<CatalogProduct | null> => getProduct(id),
);

export async function getSubsidyEstimates(
  id: number,
  wardId?: number,
): Promise<CatalogSubsidyEstimatesResult | null> {
  if (!isValidPositiveInt(id)) return null;
  const hasWard = wardId !== undefined && isValidPositiveInt(wardId);
  const path = hasWard
    ? `/products/${id}/subsidy-estimates?wardId=${wardId}`
    : `/products/${id}/subsidy-estimates`;
  const raw = await fetchNullable<CatalogSubsidyEstimatesResult>(
    path,
    hasWard
      ? { cache: 'no-store' }
      : { next: { revalidate: 60, tags: ['products', `product-${id}`, 'schemes'] } },
  );
  if (!raw) return null;
  return {
    sellingPrice: toNumber(raw.sellingPrice),
    estimates: (raw.estimates ?? []).map((item) => ({
      ...item,
      subsidyPercentage: toNumber(item.subsidyPercentage),
      maxAmount: toNumber(item.maxAmount),
      remainingQuota: toNumber(item.remainingQuota),
      estimatedGrant: toNumber(item.estimatedGrant),
      estimatedFarmerPrice: toNumber(item.estimatedFarmerPrice),
    })),
  };
}

export async function getSchemes(
  query: SchemeQuery = {},
): Promise<CatalogScheme[]> {
  const params = new URLSearchParams();
  if (query.municipalityId && isValidPositiveInt(query.municipalityId)) {
    params.set('municipalityId', String(query.municipalityId));
  }
  if (query.categoryId && isValidPositiveInt(query.categoryId)) {
    params.set('categoryId', String(query.categoryId));
  }
  if (query.status) params.set('status', query.status);
  const qs = params.toString();
  const list = await apiFetch<CatalogScheme[]>(
    qs ? `/subsidies/schemes?${qs}` : '/subsidies/schemes',
    { next: { revalidate: 60, tags: ['schemes'] } },
  );
  return (list ?? []).map(normalizeScheme);
}

export async function getScheme(
  id: number,
  opts?: { noStore?: boolean },
): Promise<CatalogScheme | null> {
  if (!isValidPositiveInt(id)) return null;
  const raw = await fetchNullable<CatalogScheme>(
    `/subsidies/schemes/${id}`,
    opts?.noStore
      ? { cache: 'no-store' }
      : { next: { revalidate: 60, tags: ['schemes'] } },
  );
  return raw ? normalizeScheme(raw) : null;
}

export async function getMunicipalities(): Promise<CatalogMunicipality[]> {
  return apiFetch<CatalogMunicipality[]>('/geo/municipalities', {
    next: { revalidate: 60 },
  });
}

export async function getWards(
  municipalityId: number,
): Promise<CatalogWard[] | null> {
  if (!isValidPositiveInt(municipalityId)) return null;
  return fetchNullable<CatalogWard[]>(
    `/geo/municipalities/${municipalityId}/wards`,
    { next: { revalidate: 60 } },
  );
}
