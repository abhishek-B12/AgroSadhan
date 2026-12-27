'use client';

import { ClipboardList, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { AppLocale } from '@/lib/formatters';
import type {
  OfficerClaimSummary,
  OfficerClaimsStatusFilter,
  OfficerPagination,
  OfficerScheme,
} from '@/lib/types/officer';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Select,
} from '@/components/ui';
import { UrlPagination } from '@/components/catalog/url-pagination';
import {
  buildClaimReviewHref,
  OfficerClaimsTable,
} from './officer-claims-table';

export interface OfficerClaimsQueueProps {
  items: OfficerClaimSummary[];
  pagination: OfficerPagination;
  schemes: OfficerScheme[];
  status: OfficerClaimsStatusFilter;
  schemeId?: number;
  search: string;
  municipalityParam?: number;
  locale: AppLocale;
}

const STATUS_TABS: readonly OfficerClaimsStatusFilter[] = [
  'all',
  'pending',
  'approved',
  'rejected',
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function OfficerClaimsQueue({
  items,
  pagination,
  schemes,
  status,
  schemeId,
  search,
  municipalityParam,
  locale,
}: OfficerClaimsQueueProps) {
  const tClaims = useTranslations('officer.claims');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const router = useRouter();

  const searchRef = useRef<HTMLInputElement>(null);
  const [searchInput, setSearchInput] = useState(search);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === '/') {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }

      if (items.length === 0) return;

      if (event.key === 'j') {
        event.preventDefault();
        setFocusedIndex((prev) => Math.min(items.length - 1, prev + 1));
      } else if (event.key === 'k') {
        event.preventDefault();
        setFocusedIndex((prev) => (prev <= 0 ? 0 : prev - 1));
      } else if (event.key === 'Enter' && focusedIndex >= 0 && items[focusedIndex]) {
        event.preventDefault();
        router.push(buildClaimReviewHref(items[focusedIndex], municipalityParam));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedIndex, items, municipalityParam, router]);

  const navigateWithFilters = (next: {
    status?: OfficerClaimsStatusFilter;
    schemeId?: string;
    search?: string;
  }) => {
    const params = new URLSearchParams();
    if (municipalityParam) {
      params.set('municipalityId', String(municipalityParam));
    }
    const resolvedStatus = next.status ?? status;
    if (resolvedStatus !== 'all') {
      params.set('status', resolvedStatus);
    }
    const resolvedScheme =
      next.schemeId !== undefined
        ? next.schemeId
        : schemeId
          ? String(schemeId)
          : '';
    if (resolvedScheme) {
      params.set('schemeId', resolvedScheme);
    }
    const resolvedSearch =
      next.search !== undefined ? next.search : searchInput.trim();
    if (resolvedSearch) {
      params.set('search', resolvedSearch);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigateWithFilters({ search: searchInput.trim() });
  };

  const handleReset = () => {
    setSearchInput('');
    const params = new URLSearchParams();
    if (municipalityParam) {
      params.set('municipalityId', String(municipalityParam));
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const hasFilters =
    status !== 'all' || Boolean(schemeId) || Boolean(search.trim());

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 p-4">
          <div
            role="tablist"
            aria-label={tClaims('tabsLabel')}
            className="flex flex-wrap gap-2"
          >
            {STATUS_TABS.map((tab) => {
              const selected = status === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => navigateWithFilters({ status: tab })}
                  className={cn(
                    'inline-flex min-h-[44px] items-center rounded-md border px-3.5 text-sm font-semibold cursor-pointer transition-colors',
                    selected
                      ? 'border-primary bg-primary text-primary-contrast'
                      : 'border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text',
                  )}
                >
                  {tClaims(`tabs.${tab}`)}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-5">
              <label
                htmlFor="officer-claims-scheme"
                className="mb-1.5 block text-sm font-medium text-text"
              >
                {tClaims('schemeFilterLabel')}
              </label>
              <Select
                id="officer-claims-scheme"
                value={schemeId ? String(schemeId) : ''}
                onChange={(event) =>
                  navigateWithFilters({ schemeId: event.target.value })
                }
              >
                <option value="">{tClaims('allSchemesOption')}</option>
                {schemes.map((scheme) => (
                  <option key={scheme.id} value={scheme.id}>
                    {scheme.title}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-5">
              <label
                htmlFor="officer-claims-search"
                className="mb-1.5 block text-sm font-medium text-text"
              >
                {tClaims('searchLabel')}
              </label>
              <Input
                ref={searchRef}
                id="officer-claims-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={tClaims('searchPlaceholder')}
              />
            </div>

            <div className="flex gap-2 md:col-span-2">
              <Button
                type="submit"
                size="md"
                className="flex-1"
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
              >
                {tCommon('search')}
              </Button>
              {hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  aria-label={tClaims('clearFilters')}
                  onClick={handleReset}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <p>{tClaims('pendingFirstNote')}</p>
        <p className="hidden md:block font-mono">{tClaims('shortcutHint')}</p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title={
            hasFilters ? tClaims('filteredEmptyTitle') : tClaims('emptyTitle')
          }
          description={
            hasFilters
              ? tClaims('filteredEmptyDescription')
              : tClaims('emptyDescription')
          }
        />
      ) : (
        <>
          <OfficerClaimsTable
            items={items}
            municipalityParam={municipalityParam}
            locale={locale}
            focusedIndex={focusedIndex}
          />
          <UrlPagination
            page={pagination.page}
            totalPages={pagination.totalPages}
          />
        </>
      )}
    </div>
  );
}
