import { normalizeDigits } from './formatters';
import type { CatalogScheme, ProductQuery, SchemeQuery } from './types/catalog';

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function firstParam(raw: RawSearchParams, key: string): string {
  const val = raw[key];
  if (Array.isArray(val)) {
    return typeof val[0] === 'string' ? val[0] : '';
  }
  return typeof val === 'string' ? val : '';
}

export function parsePositiveIntParam(raw: string): number | undefined {
  const cleaned = normalizeDigits(raw.trim());
  if (!/^\d+$/.test(cleaned)) {
    return undefined;
  }
  const num = Number.parseInt(cleaned, 10);
  return Number.isSafeInteger(num) && num > 0 ? num : undefined;
}

export function parsePositiveAmountParam(raw: string): number | undefined {
  const cleaned = normalizeDigits(raw.trim()).replace(/,/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    return undefined;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

export function computeSellingPrice(
  price: number,
  discountPercent: number,
): number {
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
  const safeDiscount =
    Number.isFinite(discountPercent) && discountPercent > 0
      ? Math.min(100, discountPercent)
      : 0;
  return Math.round(safePrice * (1 - safeDiscount / 100) * 100) / 100;
}

export function sanitizeMarketplaceQuery(raw: RawSearchParams): ProductQuery {
  const searchRaw = firstParam(raw, 'search').trim().slice(0, 100);
  const categorySlugRaw = firstParam(raw, 'categorySlug').trim().toLowerCase();
  const subsidyRaw = firstParam(raw, 'subsidyAvailable').trim().toLowerCase();

  return {
    ...(searchRaw ? { search: searchRaw } : {}),
    ...(parsePositiveIntParam(firstParam(raw, 'categoryId'))
      ? { categoryId: parsePositiveIntParam(firstParam(raw, 'categoryId')) }
      : {}),
    ...(/^[a-z0-9-]{1,100}$/.test(categorySlugRaw)
      ? { categorySlug: categorySlugRaw }
      : {}),
    ...(parsePositiveAmountParam(firstParam(raw, 'minPrice'))
      ? { minPrice: parsePositiveAmountParam(firstParam(raw, 'minPrice')) }
      : {}),
    ...(parsePositiveAmountParam(firstParam(raw, 'maxPrice'))
      ? { maxPrice: parsePositiveAmountParam(firstParam(raw, 'maxPrice')) }
      : {}),
    ...(parsePositiveIntParam(firstParam(raw, 'municipalityId'))
      ? {
          municipalityId: parsePositiveIntParam(
            firstParam(raw, 'municipalityId'),
          ),
        }
      : {}),
    ...(parsePositiveIntParam(firstParam(raw, 'wardId'))
      ? { wardId: parsePositiveIntParam(firstParam(raw, 'wardId')) }
      : {}),
    ...(subsidyRaw === 'true' || subsidyRaw === '1'
      ? { subsidyAvailable: true }
      : {}),
    page: parsePositiveIntParam(firstParam(raw, 'page')) ?? 1,
    limit: 12,
  };
}

export function sanitizeSubsidyQuery(raw: RawSearchParams): SchemeQuery & {
  search?: string;
} {
  const searchRaw = firstParam(raw, 'search').trim().slice(0, 100);
  return {
    ...(parsePositiveIntParam(firstParam(raw, 'municipalityId'))
      ? {
          municipalityId: parsePositiveIntParam(
            firstParam(raw, 'municipalityId'),
          ),
        }
      : {}),
    ...(parsePositiveIntParam(firstParam(raw, 'categoryId'))
      ? { categoryId: parsePositiveIntParam(firstParam(raw, 'categoryId')) }
      : {}),
    ...(searchRaw ? { search: searchRaw } : {}),
  };
}

export function getNowMs(): number {
  return Date.now();
}

export function selectLiveNearestSchemes(
  schemes: ReadonlyArray<CatalogScheme>,
  limit = 3,
): CatalogScheme[] {
  const nowMs = getNowMs();
  return [...schemes]
    .filter(
      (s) =>
        s.status === 'ACTIVE' &&
        s.remainingQuota > 0 &&
        Date.parse(s.deadline) >= nowMs,
    )
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))
    .slice(0, limit);
}
