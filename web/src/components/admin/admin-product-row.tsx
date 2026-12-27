'use client';

import { Flag, ShieldCheck, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  formatDate,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { AdminModerationProduct } from '@/lib/types/admin';
import { ProductImage } from '@/components/catalog/product-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export interface AdminProductRowProps {
  product: AdminModerationProduct;
  locale: AppLocale;
  showVendorLink?: boolean;
  onFlag: (product: AdminModerationProduct) => void;
  onUnflag: (product: AdminModerationProduct) => void;
  onDelete: (product: AdminModerationProduct) => void;
}

export function AdminProductRow({
  product,
  locale,
  showVendorLink = false,
  onFlag,
  onUnflag,
  onDelete,
}: AdminProductRowProps) {
  const t = useTranslations('admin.moderation');

  return (
    <Card data-admin-product-id={product.id}>
      <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="h-16 w-20 shrink-0 overflow-hidden rounded-md border border-border">
            <ProductImage
              imageUrl={product.imageUrl}
              alt={product.title}
              placeholderAlt={product.title}
              width={80}
              height={64}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-text">
                {product.title}
              </span>
              <Badge variant="neutral">{product.category.name}</Badge>
              <Badge variant={product.isFlagged ? 'danger' : 'success'}>
                {product.isFlagged
                  ? t('statusBadge.flagged')
                  : t('statusBadge.active')}
              </Badge>
            </div>

            <p className="text-sm text-text-muted">
              {showVendorLink ? (
                <>
                  <Link
                    href={`/admin/vendors/${product.vendorProfile.userId}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {product.vendorProfile.businessName}
                  </Link>{' '}
                  &middot;{' '}
                </>
              ) : null}
              {formatMoney(product.price, locale)} / {product.unit.symbol} &middot;{' '}
              {t('stockCount', {
                count: formatLocaleNumber(product.stockQuantity, locale, 0),
              })}
            </p>

            {product.isFlagged ? (
              <p className="text-xs text-danger">
                {t('reasonPrefix')}: {product.flagReason || t('noReason')}
                {product.flaggedAt
                  ? ` · ${formatDate(product.flaggedAt, locale)}`
                  : ''}
                {product.flaggedBy?.name ? ` · ${product.flaggedBy.name}` : ''}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {product.isFlagged ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              onClick={() => onUnflag(product)}
            >
              {t('actions.unflag')}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Flag className="h-4 w-4 text-danger" aria-hidden="true" />}
              onClick={() => onFlag(product)}
            >
              {t('actions.flag')}
            </Button>
          )}

          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => onDelete(product)}
          >
            {t('actions.delete')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
