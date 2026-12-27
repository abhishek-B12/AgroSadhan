import { AlertCircle, SearchX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCategories, getMunicipalities, getSchemes } from '@/lib/catalog';
import {
  getNowMs,
  sanitizeSubsidyQuery,
  type RawSearchParams,
} from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import { groupMunicipalities } from '@/lib/geo-utils';
import { buildPageMetadata } from '@/lib/metadata';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PagedSchemeList } from '@/components/catalog/paged-scheme-list';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tSchemes = await getTranslations({
    locale,
    namespace: 'catalog.schemes',
  });
  return buildPageMetadata({
    locale,
    path: '/subsidies',
    title: tSchemes('metaTitle'),
    description: tSchemes('metaDescription'),
  });
}

export default async function SubsidiesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const [{ locale }, rawParams] = await Promise.all([params, searchParams]);
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const query = sanitizeSubsidyQuery(rawParams);

  const [tCommon, tFilters, tSchemes, catRes, muniRes, schemesRes] =
    await Promise.all([
      getTranslations('common'),
      getTranslations('catalog.filters'),
      getTranslations('catalog.schemes'),
      getCategories().catch(() => []),
      getMunicipalities().catch(() => []),
      getSchemes({
        municipalityId: query.municipalityId,
        categoryId: query.categoryId,
      })
        .then((data) => ({ ok: true as const, data }))
        .catch(() => ({ ok: false as const })),
    ]);

  const searchNeedle = query.search?.toLowerCase();
  const filteredSchemes = schemesRes.ok
    ? schemesRes.data.filter((item) => {
        if (!searchNeedle) return true;
        return (
          item.title.toLowerCase().includes(searchNeedle) ||
          item.description.toLowerCase().includes(searchNeedle) ||
          item.municipality.name.toLowerCase().includes(searchNeedle) ||
          item.category.name.toLowerCase().includes(searchNeedle)
        );
      })
    : [];

  const groupedMunicipalities = groupMunicipalities(muniRes);
  const nowMs = getNowMs();
  const filterKey = JSON.stringify(query);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold text-text sm:text-3xl">
          {tSchemes('title')}
        </h1>
        <p className="text-sm text-text-muted sm:text-base">
          {tSchemes('subtitle')}
        </p>
      </header>

      <form
        action={`/${appLocale}/subsidies`}
        method="GET"
        className="rounded-lg border border-border bg-surface p-4 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="subsidies-search"
              className="text-sm font-semibold text-text"
            >
              {tSchemes('searchLabel')}
            </label>
            <Input
              id="subsidies-search"
              name="search"
              type="search"
              defaultValue={query.search ?? ''}
              maxLength={100}
              placeholder={tSchemes('searchPlaceholder')}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="subsidies-muni"
              className="text-sm font-semibold text-text"
            >
              {tFilters('municipality')}
            </label>
            <Select
              id="subsidies-muni"
              name="municipalityId"
              defaultValue={
                query.municipalityId ? String(query.municipalityId) : ''
              }
            >
              <option value="">{tFilters('allMunicipalities')}</option>
              {groupedMunicipalities.map((group) => (
                <optgroup key={group.key} label={group.label}>
                  {group.items.map((m) => (
                    <option key={m.id} value={m.id}>
                      {`${m.name} (${m.districtName})`}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="subsidies-category"
              className="text-sm font-semibold text-text"
            >
              {tFilters('category')}
            </label>
            <Select
              id="subsidies-category"
              name="categoryId"
              defaultValue={query.categoryId ? String(query.categoryId) : ''}
            >
              <option value="">{tFilters('allCategories')}</option>
              {catRes.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-end gap-2">
            <Button type="submit" className="min-h-[44px] flex-1">
              {tFilters('apply')}
            </Button>
            <Link
              href="/subsidies"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-surface-2 px-4 text-sm font-semibold text-text hover:border-primary hover:text-primary"
            >
              {tFilters('reset')}
            </Link>
          </div>
        </div>
      </form>

      {!schemesRes.ok ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle
              className="h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <span>{tSchemes('loadError')}</span>
          </span>
          <Link
            href="/subsidies"
            className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-text hover:border-primary hover:text-primary"
          >
            {tCommon('retry')}
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm font-medium text-text-muted tabular-nums">
            {tSchemes('resultsCount', { count: filteredSchemes.length })}
          </p>

          {filteredSchemes.length === 0 ? (
            <EmptyState
              icon={<SearchX className="h-6 w-6" />}
              title={tSchemes('emptyTitle')}
              description={tSchemes('emptyDescription')}
              action={
                <Link
                  href="/subsidies"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
                >
                  {tSchemes('resetFilters')}
                </Link>
              }
            />
          ) : (
            <PagedSchemeList
              key={filterKey}
              schemes={filteredSchemes}
              locale={appLocale}
              nowMs={nowMs}
              pageSize={12}
            />
          )}
        </>
      )}
    </div>
  );
}
