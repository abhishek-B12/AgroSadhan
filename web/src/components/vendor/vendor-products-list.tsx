'use client';

import { AlertCircle, PackagePlus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useUndoCollapse } from '@/hooks/use-undo-collapse';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import type { CatalogPagination } from '@/lib/catalog';
import type { AppLocale } from '@/lib/formatters';
import type { VendorProduct } from '@/lib/types/vendor';
import {
  deleteProduct,
  parseVendorBlockedWriteError,
} from '@/lib/vendor-client';
import {
  Button,
  ConsoleLedgerTable,
  EmptyState,
  Modal,
  Pagination,
  useToast,
} from '@/components/ui';
import { LazyHoldButton, LazyUndoToast } from '@/components/ui/lazy-actions';
import {
  VendorProductDesktopRow,
  VendorProductMobileCard,
} from './vendor-product-row';
import {
  VendorProductsToolbar,
  type VendorProductsFilterStatus,
} from './vendor-products-toolbar';

export type { VendorProductsFilterStatus };

export interface VendorProductsListProps {
  initialItems: VendorProduct[];
  pagination: CatalogPagination;
  initialStatus: VendorProductsFilterStatus;
  isVerified: boolean;
  locale: AppLocale;
}

export function VendorProductsList({
  initialItems,
  pagination,
  initialStatus,
  isVerified,
  locale,
}: VendorProductsListProps) {
  const tProducts = useTranslations('vendor.products');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const router = useRouter();
  const { pendingEntries, scheduleCollapse, undo, isCollapsed } =
    useUndoCollapse(5000, true);

  const [prevInitial, setPrevInitial] = useState(initialItems);
  const [items, setItems] = useState<VendorProduct[]>(initialItems);
  const [statusFilter, setStatusFilter] =
    useState<VendorProductsFilterStatus>(initialStatus);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<VendorProduct | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (initialItems !== prevInitial) {
    setPrevInitial(initialItems);
    setItems(initialItems);
  }

  const visibleItems = useMemo(
    () => items.filter((item) => !isCollapsed(String(item.id))),
    [isCollapsed, items],
  );

  const counts = useMemo(
    () => ({
      all: visibleItems.length,
      active: visibleItems.filter((item) => !item.isFlagged).length,
      flagged: visibleItems.filter((item) => item.isFlagged).length,
    }),
    [visibleItems],
  );

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return visibleItems.filter((item) => {
      if (statusFilter === 'active' && item.isFlagged) return false;
      if (statusFilter === 'flagged' && !item.isFlagged) return false;
      if (query && !item.title.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [visibleItems, searchQuery, statusFilter]);

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteError(null);
    setDeleteTarget(null);

    scheduleCollapse(
      String(target.id),
      tProducts('undoDeleteLabel', { title: target.title }),
      async () => {
        try {
          await deleteProduct(target.id, { keepalive: true });
          setItems((prev) => prev.filter((item) => item.id !== target.id));
          toast({ variant: 'success', title: tProducts('deleteSuccess') });
          router.refresh();
        } catch (error) {
          const blocked = parseVendorBlockedWriteError(error);
          const msg = blocked
            ? tProducts('unverifiedWriteMessage')
            : error instanceof ApiError
              ? error.message
              : tProducts('deleteError');
          setDeleteError(msg);
          toast({ variant: 'danger', title: msg });
        }
      },
    );
  };

  const handlePageChange = (nextPage: number) => {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set('page', String(nextPage));
    if (statusFilter !== 'all') params.set('status', statusFilter);
    const qs = params.toString();
    router.push(qs ? `/vendor/products?${qs}` : '/vendor/products');
  };

  return (
    <div className="space-y-5">
      <VendorProductsToolbar
        isVerified={isVerified}
        statusFilter={statusFilter}
        counts={counts}
        searchQuery={searchQuery}
        locale={locale}
        onStatusChange={setStatusFilter}
        onSearchChange={setSearchQuery}
      />

      {visibleItems.length === 0 ? (
        <EmptyState
          icon={<PackagePlus className="h-6 w-6" />}
          title={tProducts('emptyTitle')}
          description={tProducts('emptyDescription')}
          action={
            isVerified ? (
              <Link
                href="/vendor/products/new"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
              >
                {tProducts('addProductButton')}
              </Link>
            ) : (
              <Link
                href="/vendor/documents"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-surface-2 px-4 text-sm font-semibold text-primary hover:border-primary"
              >
                {tProducts('goDocumentsLink')}
              </Link>
            )
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={tProducts('filteredEmptyTitle')}
          description={tProducts('filteredEmptyDescription')}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
            >
              {tProducts('clearFiltersButton')}
            </Button>
          }
        />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filteredItems.map((product) => (
              <VendorProductMobileCard
                key={product.id}
                product={product}
                locale={locale}
                isVerified={isVerified}
                onRequestDelete={(target) => {
                  setDeleteError(null);
                  setDeleteTarget(target);
                }}
              />
            ))}
          </div>

          <ConsoleLedgerTable
            caption={tProducts('title')}
            className="hidden md:block"
          >
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">{tProducts('colProduct')}</th>
                <th scope="col">{tProducts('colCategory')}</th>
                <th scope="col" className="text-right">{tProducts('colPrice')}</th>
                <th scope="col" className="text-right">{tProducts('colStock')}</th>
                <th scope="col">{tProducts('colStatus')}</th>
                <th scope="col">{tProducts('colDate')}</th>
                <th scope="col" className="text-right">{tProducts('colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((product) => (
                <VendorProductDesktopRow
                  key={product.id}
                  product={product}
                  locale={locale}
                  isVerified={isVerified}
                  onRequestDelete={(target) => {
                    setDeleteError(null);
                    setDeleteTarget(target);
                  }}
                />
              ))}
            </tbody>
          </ConsoleLedgerTable>
        </>
      )}

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        onPageChange={handlePageChange}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        title={tProducts('confirmDeleteTitle')}
        description={
          deleteTarget
            ? tProducts('confirmDeleteBody', { title: deleteTarget.title })
            : undefined
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
            >
              {tCommon('cancel')}
            </Button>
            {deleteTarget ? (
              <LazyHoldButton
                label={tProducts('confirmDeleteButton')}
                variant="danger"
                resetKey={deleteTarget.id}
                onConfirm={handleConfirmDelete}
              />
            ) : null}
          </>
        }
      >
        {deleteError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-text"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <span>{deleteError}</span>
          </div>
        ) : null}
      </Modal>

      {pendingEntries.length > 0 ? (
        <LazyUndoToast entries={pendingEntries} onUndo={undo} />
      ) : null}
    </div>
  );
}
