'use client';

import { ChevronDown, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import type { CatalogCategory, CatalogMunicipality } from '@/lib/catalog';
import { cn } from '@/lib/cn';

export interface GroupedMunicipalityBucket {
  key: string;
  label: string;
  items: CatalogMunicipality[];
}

export interface FilterFieldsFormProps {
  categories: CatalogCategory[];
  groupedMunicipalities: GroupedMunicipalityBucket[];
  search: string;
  categoryId: string;
  municipalityId: string;
  minPrice: string;
  maxPrice: string;
  subsidyAvailable: boolean;
  moreOpen: boolean;
  onSearchChange: (val: string) => void;
  onCategoryChange: (val: string) => void;
  onMunicipalityChange: (val: string) => void;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  onSubsidyToggle: (val: boolean) => void;
  onToggleMore: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onReset: () => void;
}

export function FilterFieldsForm({
  categories,
  groupedMunicipalities,
  search,
  categoryId,
  municipalityId,
  minPrice,
  maxPrice,
  subsidyAvailable,
  moreOpen,
  onSearchChange,
  onCategoryChange,
  onMunicipalityChange,
  onMinPriceChange,
  onMaxPriceChange,
  onSubsidyToggle,
  onToggleMore,
  onSubmit,
  onReset,
}: FilterFieldsFormProps) {
  const tFilters = useTranslations('catalog.filters');
  const searchId = useId();
  const catId = useId();
  const muniId = useId();
  const minId = useId();
  const maxId = useId();

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={searchId} className="text-sm font-semibold text-text">
            {tFilters('search')}
          </label>
          <Input
            id={searchId}
            name="search"
            type="search"
            value={search}
            maxLength={100}
            placeholder={tFilters('searchPlaceholder')}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={catId} className="text-sm font-semibold text-text">
            {tFilters('category')}
          </label>
          <Select
            id={catId}
            name="categoryId"
            value={categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            <option value="">{tFilters('allCategories')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="rounded-md border border-border bg-surface-2/60 px-3 py-2">
          <Toggle
            checked={subsidyAvailable}
            onChange={onSubsidyToggle}
            label={tFilters('subsidyOnly')}
          />
        </div>
      </div>

      <div className="border-t border-border pt-3">
        <button
          type="button"
          aria-expanded={moreOpen}
          onClick={onToggleMore}
          className="inline-flex min-h-[44px] w-full items-center justify-between rounded-md border border-border bg-surface-2 px-3 text-sm font-semibold text-text hover:border-primary hover:text-primary cursor-pointer"
        >
          <span>
            {moreOpen ? tFilters('fewerFilters') : tFilters('moreFilters')}
          </span>
          <ChevronDown
            className={cn(
              'h-4 w-4 transition-transform',
              moreOpen ? 'rotate-180' : '',
            )}
            aria-hidden="true"
          />
        </button>

        {moreOpen ? (
          <div className="mt-3 space-y-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={muniId} className="text-sm font-semibold text-text">
                {tFilters('municipality')}
              </label>
              <Select
                id={muniId}
                name="municipalityId"
                value={municipalityId}
                onChange={(e) => onMunicipalityChange(e.target.value)}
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

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor={minId} className="text-sm font-semibold text-text">
                  {tFilters('minPrice')}
                </label>
                <Input
                  id={minId}
                  name="minPrice"
                  type="text"
                  inputMode="decimal"
                  value={minPrice}
                  placeholder="0"
                  onChange={(e) => onMinPriceChange(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor={maxId} className="text-sm font-semibold text-text">
                  {tFilters('maxPrice')}
                </label>
                <Input
                  id={maxId}
                  name="maxPrice"
                  type="text"
                  inputMode="decimal"
                  value={maxPrice}
                  placeholder="100000"
                  onChange={(e) => onMaxPriceChange(e.target.value)}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button type="submit" className="min-h-[48px] flex-1">
          {tFilters('apply')}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onReset}
          className="min-h-[48px]"
          leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
        >
          {tFilters('reset')}
        </Button>
      </div>
    </form>
  );
}
