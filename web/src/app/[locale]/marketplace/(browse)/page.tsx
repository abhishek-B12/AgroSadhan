import { AlertCircle, SearchX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCategories, getMunicipalities, getProducts } from '@/lib/catalog';
import {
  sanitizeMarketplaceQuery,
  type RawSearchParams,
} from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import { buildPageMetadata } from '@/lib/metadata';
import { EmptyState } from '@/components/ui/empty-state';
import { LiquidNav, type LiquidNavItem } from '@/components/ui/liquid-nav';
import { FilterBar } from '@/components/catalog/filter-bar';
import { ProductGrid } from '@/components/catalog/product-grid';
import { UrlPagination } from '@/components/catalog/url-pagination';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tMkt = await getTranslations({
    locale,
    namespace: 'catalog.marketplace',
  });
  return buildPageMetadata({
    locale,
    path: '/marketplace',
    title: tMkt('metaTitle'),
    description: tMkt('metaDescription'),
  });
}

function buildCategoryHref(
  query: ReturnType<typeof sanitizeMarketplaceQuery>,
  catId?: number,
): string {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (catId !== undefined) params.set('categoryId', String(catId));
  if (query.municipalityId) params.set('municipalityId', String(query.municipalityId));
  if (query.minPrice !== undefined) params.set('minPrice', String(query.minPrice));
  if (query.maxPrice !== undefined) params.set('maxPrice', String(query.maxPrice));
  if (query.subsidyAvailable) params.set('subsidyAvailable', 'true');
  const qs = params.toString();
  return qs ? `/marketplace?${qs}` : '/marketplace';
}

export default async function MarketplacePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const [{ locale }, rawParams] = await Promise.all([params, searchParams]);
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const query = sanitizeMarketplaceQuery(rawParams);

  const [tCommon, tMkt, tFilters, catRes, muniRes, productsRes] = await Promise.all([
    getTranslations('common'),
    getTranslations('catalog.marketplace'),
    getTranslations('catalog.filters'),
    getCategories().catch(() => []),
    getMunicipalities().catch(() => []),
    getProducts(query)
      .then((data) => ({ ok: true as const, data }))
      .catch(() => ({ ok: false as const })),
  ]);

  const activeCategoryId =
    query.categoryId ??
    catRes.find((c) => c.slug === query.categorySlug)?.id;

  const categoryNavItems: LiquidNavItem[] = [
    {
      key: 'all',
      href: buildCategoryHref(query, undefined),
      label: tFilters('allCategories'),
      active: activeCategoryId === undefined,
    },
    ...catRes.map((cat) => ({
      key: String(cat.id),
      href: buildCategoryHref(query, cat.id),
      label: cat.name,
      active: activeCategoryId === cat.id,
    })),
  ];

  const filterKey = JSON.stringify(query);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold text-text sm:text-3xl">
          {tMkt('title')}
        </h1>
        <p className="text-sm text-text-muted sm:text-base">
          {tMkt('subtitle')}
        </p>
      </header>

      <LiquidNav
        ariaLabel={tFilters('categoryStripLabel')}
        items={categoryNavItems}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[276px_minmax(0,1fr)] md:items-start">
        <div className="md:sticky md:top-20">
          <FilterBar
            key={filterKey}
            categories={catRes}
            municipalities={muniRes}
            initialQuery={query}
          />
        </div>

        <div className="min-w-0 space-y-5">
          {!productsRes.ok ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-danger"
                  aria-hidden="true"
                />
                <span>{tMkt('loadError')}</span>
              </span>
              <Link
                href="/marketplace"
                className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-text hover:border-primary hover:text-primary"
              >
                {tCommon('retry')}
              </Link>
            </div>
          ) : (
            <>
              <p className="text-sm font-medium text-text-muted tabular-nums">
                {tMkt('resultsCount', {
                  count: productsRes.data.pagination.total,
                })}
              </p>

              {productsRes.data.items.length === 0 ? (
                <EmptyState
                  icon={<SearchX className="h-6 w-6" />}
                  title={tMkt('emptyTitle')}
                  description={tMkt('emptyDescription')}
                  action={
                    <Link
                      href="/marketplace"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
                    >
                      {tMkt('resetFilters')}
                    </Link>
                  }
                />
              ) : (
                <>
                  <ProductGrid
                    products={productsRes.data.items}
                    locale={appLocale}
                  />
                  <UrlPagination
                    page={productsRes.data.pagination.page}
                    totalPages={productsRes.data.pagination.totalPages}
                  />
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
