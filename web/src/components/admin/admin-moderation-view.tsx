'use client';

import { Info, PackageSearch, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { cn } from '@/lib/cn';
import type { AppLocale } from '@/lib/formatters';
import type {
  AdminModerationProduct,
  AdminProductsResult,
  AdminProductsStatusFilter,
} from '@/lib/types/admin';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { AdminModerationLedgerTable } from './admin-moderation-ledger-table';
import { AdminProductRow } from './admin-product-row';
import {
  ProductFlagModal,
  ProductModerationConfirmModal,
} from './product-moderation-modals';

export interface AdminModerationViewProps {
  result: AdminProductsResult;
  currentStatus: AdminProductsStatusFilter;
  currentSearch: string;
  locale: AppLocale;
}

const STATUS_TABS: AdminProductsStatusFilter[] = ['all', 'flagged', 'active'];

export function AdminModerationView({
  result,
  currentStatus,
  currentSearch,
  locale,
}: AdminModerationViewProps) {
  const t = useTranslations('admin.moderation');
  const tCommon = useTranslations('common');
  const router = useRouter();

  const [searchInput, setSearchInput] = useState(currentSearch);
  const [flagTarget, setFlagTarget] = useState<AdminModerationProduct | null>(
    null,
  );
  const [confirmState, setConfirmState] = useState<{
    mode: 'unflag' | 'delete';
    product: AdminModerationProduct;
  } | null>(null);

  function pushParams(
    status: AdminProductsStatusFilter,
    search: string,
    page: number,
  ) {
    const params = new URLSearchParams({ status, page: String(page) });
    if (search.trim()) {
      params.set('search', search.trim());
    }
    router.push(`/admin/moderation?${params.toString()}`);
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    pushParams(currentStatus, searchInput, 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-sm">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-text">{t('vendorNoticeTitle')}</p>
          <p className="text-text-muted">{t('vendorNoticeBody')}</p>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label={t('statusTabsLabel')}
          >
            {STATUS_TABS.map((status) => {
              const active = currentStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => pushParams(status, searchInput, 1)}
                  className={cn(
                    'inline-flex min-h-[44px] items-center rounded-md border px-4 text-sm font-semibold transition-colors cursor-pointer',
                    active
                      ? 'border-primary bg-primary text-primary-contrast'
                      : 'border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text',
                  )}
                >
                  {t(`tabs.${status}`)}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2"
          >
            <Input
              aria-label={t('searchLabel')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full sm:w-64"
            />
            <Button
              type="submit"
              variant="outline"
              leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
            >
              {tCommon('search')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<PackageSearch className="h-6 w-6" />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <div className="space-y-3">
          <div className="space-y-3 md:hidden">
            {result.items.map((product) => (
              <AdminProductRow
                key={product.id}
                product={product}
                locale={locale}
                showVendorLink
                onFlag={setFlagTarget}
                onUnflag={(p) => setConfirmState({ mode: 'unflag', product: p })}
                onDelete={(p) => setConfirmState({ mode: 'delete', product: p })}
              />
            ))}
          </div>

          <AdminModerationLedgerTable
            items={result.items}
            locale={locale}
            onFlag={setFlagTarget}
            onUnflag={(p) => setConfirmState({ mode: 'unflag', product: p })}
            onDelete={(p) => setConfirmState({ mode: 'delete', product: p })}
          />

          <Pagination
            page={result.pagination.page}
            totalPages={result.pagination.totalPages}
            onPageChange={(nextPage) =>
              pushParams(currentStatus, currentSearch, nextPage)
            }
          />
        </div>
      )}

      {flagTarget ? (
        <ProductFlagModal
          key={`flag-${flagTarget.id}`}
          open
          onClose={() => setFlagTarget(null)}
          productId={flagTarget.id}
          productTitle={flagTarget.title}
          onCompleted={() => router.refresh()}
        />
      ) : null}

      {confirmState ? (
        <ProductModerationConfirmModal
          key={`${confirmState.mode}-${confirmState.product.id}`}
          open
          onClose={() => setConfirmState(null)}
          mode={confirmState.mode}
          productId={confirmState.product.id}
          productTitle={confirmState.product.title}
          onCompleted={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}
