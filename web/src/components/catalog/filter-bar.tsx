'use client';

import { Filter } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { useRouter } from '@/i18n/navigation';
import type {
  CatalogCategory,
  CatalogMunicipality,
  ProductQuery,
} from '@/lib/catalog';
import { normalizeDigits } from '@/lib/formatters';
import { groupMunicipalities } from '@/lib/geo-utils';
import { FilterFieldsForm } from './filter-fields';

export interface FilterBarProps {
  categories: CatalogCategory[];
  municipalities: CatalogMunicipality[];
  initialQuery: ProductQuery;
}

export function FilterBar({
  categories,
  municipalities,
  initialQuery,
}: FilterBarProps) {
  const router = useRouter();
  const tFilters = useTranslations('catalog.filters');
  const tCommon = useTranslations('common');

  const resolvedCategoryId =
    initialQuery.categoryId ??
    categories.find((c) => c.slug === initialQuery.categorySlug)?.id;

  const hasSecondaryInit = Boolean(
    initialQuery.municipalityId ||
      initialQuery.minPrice !== undefined ||
      initialQuery.maxPrice !== undefined,
  );

  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(hasSecondaryInit);
  const [search, setSearch] = useState(initialQuery.search ?? '');
  const [categoryId, setCategoryId] = useState(
    resolvedCategoryId ? String(resolvedCategoryId) : '',
  );
  const [municipalityId, setMunicipalityId] = useState(
    initialQuery.municipalityId ? String(initialQuery.municipalityId) : '',
  );
  const [minPrice, setMinPrice] = useState(
    initialQuery.minPrice !== undefined ? String(initialQuery.minPrice) : '',
  );
  const [maxPrice, setMaxPrice] = useState(
    initialQuery.maxPrice !== undefined ? String(initialQuery.maxPrice) : '',
  );
  const [subsidyAvailable, setSubsidyAvailable] = useState(
    Boolean(initialQuery.subsidyAvailable),
  );

  const groupedMunicipalities = useMemo(
    () => groupMunicipalities(municipalities),
    [municipalities],
  );

  const activeCount = [
    initialQuery.search,
    resolvedCategoryId,
    initialQuery.municipalityId,
    initialQuery.minPrice,
    initialQuery.maxPrice,
    initialQuery.subsidyAvailable ? true : undefined,
  ].filter((v) => v !== undefined && v !== '').length;

  const pushFilters = (nextSubsidy: boolean) => {
    const params = new URLSearchParams();
    const cleanSearch = search.trim();
    const cleanMin = normalizeDigits(minPrice.trim());
    const cleanMax = normalizeDigits(maxPrice.trim());

    if (cleanSearch) params.set('search', cleanSearch);
    if (categoryId) params.set('categoryId', categoryId);
    if (municipalityId) params.set('municipalityId', municipalityId);
    if (cleanMin) params.set('minPrice', cleanMin);
    if (cleanMax) params.set('maxPrice', cleanMax);
    if (nextSubsidy) params.set('subsidyAvailable', 'true');

    const qs = params.toString();
    router.push(qs ? `/marketplace?${qs}` : '/marketplace');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    pushFilters(subsidyAvailable);
    setMobileOpen(false);
  };

  const handleReset = () => {
    setSearch('');
    setCategoryId('');
    setMunicipalityId('');
    setMinPrice('');
    setMaxPrice('');
    setSubsidyAvailable(false);
    setMobileOpen(false);
    router.push('/marketplace');
  };

  const renderFields = (submitOnToggle: boolean) => (
    <FilterFieldsForm
      categories={categories}
      groupedMunicipalities={groupedMunicipalities}
      search={search}
      categoryId={categoryId}
      municipalityId={municipalityId}
      minPrice={minPrice}
      maxPrice={maxPrice}
      subsidyAvailable={subsidyAvailable}
      moreOpen={moreOpen}
      onSearchChange={setSearch}
      onCategoryChange={setCategoryId}
      onMunicipalityChange={setMunicipalityId}
      onMinPriceChange={setMinPrice}
      onMaxPriceChange={setMaxPrice}
      onSubsidyToggle={(nextVal) => {
        setSubsidyAvailable(nextVal);
        if (submitOnToggle) {
          pushFilters(nextVal);
        }
      }}
      onToggleMore={() => setMoreOpen((v) => !v)}
      onSubmit={handleSubmit}
      onReset={handleReset}
    />
  );

  return (
    <>
      <aside
        aria-label={tFilters('heading')}
        className="hidden rounded-lg border border-border bg-surface p-4 shadow-sm md:block"
      >
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-text">
          <Filter className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{tFilters('heading')}</span>
        </h2>
        {!mobileOpen ? renderFields(true) : null}
      </aside>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm md:hidden">
        <div className="flex items-center gap-2 text-sm font-semibold text-text">
          <Filter className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{tFilters('heading')}</span>
          {activeCount > 0 ? (
            <span
              data-testid="active-filter-count"
              className="rounded-sm bg-accent-soft px-2 py-0.5 text-xs font-bold tabular-nums text-primary"
            >
              {tFilters('activeFilterCount', { count: activeCount })}
            </span>
          ) : null}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="mobile-filters-trigger"
          onClick={() => setMobileOpen(true)}
        >
          {tFilters('showFilters')}
        </Button>

        <Sheet
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          title={tFilters('heading')}
          description={
            activeCount > 0
              ? tFilters('activeFilterCount', { count: activeCount })
              : tCommon('filter')
          }
        >
          {renderFields(false)}
        </Sheet>
      </div>
    </>
  );
}
