'use client';

import { ArrowLeft, ShieldBan, Store, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type {
  AdminModerationProduct,
  AdminProductsResult,
  AdminVendorSummary,
} from '@/lib/types/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { AdminProductRow } from './admin-product-row';
import { BulkRemoveFlaggedModal } from './bulk-remove-flagged-modal';
import {
  ProductFlagModal,
  ProductModerationConfirmModal,
} from './product-moderation-modals';
import { RevokeVerificationModal } from './revoke-verification-modal';

export interface AdminVendorDetailProps {
  vendorUserId: number;
  vendor: AdminVendorSummary | null;
  productsResult: AdminProductsResult;
  locale: AppLocale;
}

export function AdminVendorDetail({
  vendorUserId,
  vendor,
  productsResult,
  locale,
}: AdminVendorDetailProps) {
  const t = useTranslations('admin.vendors.detail');
  const tVendors = useTranslations('admin.vendors');
  const router = useRouter();

  const [bulkOpen, setBulkOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [flagProduct, setFlagProduct] = useState<AdminModerationProduct | null>(
    null,
  );
  const [confirmState, setConfirmState] = useState<{
    mode: 'unflag' | 'delete';
    product: AdminModerationProduct;
  } | null>(null);

  const items = productsResult.items;
  const displayName =
    vendor?.businessName ||
    items[0]?.vendorProfile.businessName ||
    t('fallbackName', { id: formatLocaleNumber(vendorUserId, locale, 0) });

  const flaggedCount =
    vendor?.flaggedCount ?? items.filter((item) => item.isFlagged).length;
  const canRevoke =
    !vendor ||
    vendor.verificationStatus === 'VERIFIED' ||
    vendor.verificationStatus === 'UNKNOWN';

  return (
    <div className="space-y-6">
      <Link
        href="/admin/vendors"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t('backLink')}</span>
      </Link>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-text">{displayName}</h2>
              <Badge variant="neutral">
                #{formatLocaleNumber(vendorUserId, locale, 0)}
              </Badge>
              <Badge
                variant={
                  vendor?.verificationStatus === 'VERIFIED'
                    ? 'success'
                    : vendor?.verificationStatus === 'PENDING_VERIFICATION'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {tVendors(`statuses.${vendor?.verificationStatus ?? 'UNKNOWN'}`)}
              </Badge>
            </div>

            <div className="grid gap-1 text-sm text-text-muted sm:grid-cols-2">
              <span>
                {tVendors('fields.pan')}:{' '}
                {vendor?.panNumber ?? tVendors('notAvailable')}
              </span>
              <span>
                {tVendors('fields.phone')}:{' '}
                {vendor?.ownerPhone ?? tVendors('notAvailable')}
              </span>
              <span>
                {tVendors('fields.place')}:{' '}
                {vendor?.municipalityName
                  ? vendor.wardNumber !== null
                    ? `${vendor.municipalityName} (${tVendors('wardPrefix')} ${formatLocaleNumber(vendor.wardNumber, locale, 0)})`
                    : vendor.municipalityName
                  : tVendors('notAvailable')}
              </span>
              <span>
                {t('totalListed')}:{' '}
                {formatLocaleNumber(productsResult.pagination.total, locale, 0)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={flaggedCount === 0}
              leftIcon={<Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />}
              onClick={() => setBulkOpen(true)}
            >
              {tVendors('actions.removeFlagged', {
                count: formatLocaleNumber(flaggedCount, locale, 0),
              })}
            </Button>

            {canRevoke ? (
              <Button
                variant="danger"
                size="sm"
                leftIcon={<ShieldBan className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setRevokeOpen(true)}
              >
                {tVendors('actions.revoke')}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <div className="space-y-3">
          {items.map((product) => (
            <AdminProductRow
              key={product.id}
              product={product}
              locale={locale}
              onFlag={setFlagProduct}
              onUnflag={(p) => setConfirmState({ mode: 'unflag', product: p })}
              onDelete={(p) => setConfirmState({ mode: 'delete', product: p })}
            />
          ))}

          <Pagination
            page={productsResult.pagination.page}
            totalPages={productsResult.pagination.totalPages}
            onPageChange={(nextPage) =>
              router.push(`/admin/vendors/${vendorUserId}?page=${nextPage}`)
            }
          />
        </div>
      )}

      {bulkOpen ? (
        <BulkRemoveFlaggedModal
          open
          onClose={() => setBulkOpen(false)}
          vendorUserId={vendorUserId}
          businessName={displayName}
          flaggedCount={flaggedCount}
          locale={locale}
          onCompleted={() => router.refresh()}
        />
      ) : null}

      {revokeOpen ? (
        <RevokeVerificationModal
          key={`vendor-revoke-${vendorUserId}`}
          open
          onClose={() => setRevokeOpen(false)}
          userId={vendorUserId}
          displayName={displayName}
          role="VENDOR"
          locale={locale}
          onCompleted={() => router.refresh()}
        />
      ) : null}

      {flagProduct ? (
        <ProductFlagModal
          key={`flag-${flagProduct.id}`}
          open
          onClose={() => setFlagProduct(null)}
          productId={flagProduct.id}
          productTitle={flagProduct.title}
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
