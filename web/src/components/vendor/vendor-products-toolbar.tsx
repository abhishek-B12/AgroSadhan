'use client';

import { AlertCircle, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { Input } from '@/components/ui';

export type VendorProductsFilterStatus = 'all' | 'active' | 'flagged';

export interface VendorProductsToolbarProps {
  isVerified: boolean;
  statusFilter: VendorProductsFilterStatus;
  counts: Record<VendorProductsFilterStatus, number>;
  searchQuery: string;
  locale: AppLocale;
  onStatusChange: (status: VendorProductsFilterStatus) => void;
  onSearchChange: (value: string) => void;
}

export function VendorProductsToolbar({
  isVerified,
  statusFilter,
  counts,
  searchQuery,
  locale,
  onStatusChange,
  onSearchChange,
}: VendorProductsToolbarProps) {
  const tProducts = useTranslations('vendor.products');

  return (
    <>
      {!isVerified ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-text"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <span>{tProducts('unverifiedWriteBanner')}</span>
          </div>
          <Link
            href="/vendor/documents"
            className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-primary hover:border-primary"
          >
            {tProducts('goDocumentsLink')}
          </Link>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label={tProducts('tabsLabel')}
          className="flex flex-wrap gap-1 rounded-md border border-border bg-surface-2 p-1"
        >
          {(['all', 'active', 'flagged'] as const).map((tabKey) => {
            const active = statusFilter === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusChange(tabKey)}
                className={cn(
                  'inline-flex min-h-[44px] items-center gap-1.5 rounded-sm px-3.5 text-sm font-semibold transition-colors cursor-pointer',
                  active
                    ? 'bg-surface text-primary shadow-sm'
                    : 'text-text-muted hover:text-text',
                )}
              >
                <span>{tProducts(`tabs.${tabKey}`)}</span>
                <span className="text-xs text-text-muted">
                  ({formatLocaleNumber(counts[tabKey], locale)})
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <label htmlFor="vendor-products-search" className="sr-only">
            {tProducts('searchLabel')}
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <Input
            id="vendor-products-search"
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={tProducts('searchPlaceholder')}
            className="pl-9"
          />
        </div>
      </div>
    </>
  );
}
