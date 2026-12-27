'use client';

import { Edit, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { computeSellingPrice } from '@/lib/catalog-query';
import {
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { VendorProduct } from '@/lib/types/vendor';
import { Button, Card, CardContent } from '@/components/ui';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { LedgerStatusLabel } from '@/components/ui/ledger-list';
import { ProductImage } from '@/components/catalog/product-image';

function stockStatusInfo(
  stockQuantity: number,
  locale: AppLocale,
  tProducts: ReturnType<typeof useTranslations>,
) {
  if (stockQuantity <= 0) {
    return { tone: 'danger' as const, label: tProducts('stockOut') };
  }
  const formatted = formatLocaleNumber(stockQuantity, locale);
  if (stockQuantity < 10) {
    return {
      tone: 'warning' as const,
      label: tProducts('stockLow', { count: formatted }),
    };
  }
  return {
    tone: 'success' as const,
    label: tProducts('stockIn', { count: formatted }),
  };
}

export interface VendorProductItemProps {
  product: VendorProduct;
  locale: AppLocale;
  isVerified: boolean;
  onRequestDelete: (product: VendorProduct) => void;
}

export function VendorProductMobileCard({
  product,
  locale,
  isVerified,
  onRequestDelete,
}: VendorProductItemProps) {
  const tProducts = useTranslations('vendor.products');
  const selling = computeSellingPrice(product.price, product.discountPercent);
  const stock = stockStatusInfo(product.stockQuantity, locale, tProducts);
  const dateValue = product.flaggedAt || product.createdAt;

  return (
    <Card data-vendor-product-id={product.id}>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <div className="h-16 w-20 shrink-0 overflow-hidden rounded-sm border border-border">
            <ProductImage
              imageUrl={product.imageUrl}
              alt={product.title}
              placeholderAlt={product.title}
              width={160}
              height={120}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs tabular-nums text-text-muted">
                #{product.id}
              </span>
              <LedgerStatusLabel label={product.category.name} tone="neutral" />
              <LedgerStatusLabel label={stock.label} tone={stock.tone} />
              {product.isFlagged ? (
                <LedgerStatusLabel label={tProducts('flaggedBadge')} tone="danger" />
              ) : null}
              {!isVerified || product.hiddenFromBuyers ? (
                <LedgerStatusLabel label={tProducts('hiddenFromBuyersLabel')} tone="warning" />
              ) : null}
            </div>
            <h2 className="text-sm font-bold text-text">{product.title}</h2>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold tabular-nums text-text">
                {formatMoney(selling, locale)}
                <span className="text-xs font-normal text-text-muted">
                  {' '}/ {product.unit.symbol}
                </span>
              </span>
              {dateValue ? (
                <BsDateDisplay value={dateValue} locale={locale} inline className="text-xs" />
              ) : null}
            </div>
            {product.discountPercent > 0 ? (
              <p className="text-xs tabular-nums text-text-muted">
                <span className="line-through">
                  {formatMoney(product.price, locale)}
                </span>{' '}
                (-{formatLocaleNumber(product.discountPercent, locale)}%)
              </p>
            ) : null}
          </div>
        </div>

        {product.isFlagged ? (
          <div className="rounded-sm border border-danger/35 bg-danger-soft px-3 py-2 text-xs text-text">
            <p className="font-semibold">
              {tProducts('flagReasonNote', {
                reason: product.flagReason || tProducts('flagNoReason'),
              })}
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          {isVerified ? (
            <Link
              href={`/vendor/products/${product.id}/edit`}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-surface-2 px-3 text-sm font-semibold text-text hover:border-primary hover:text-primary"
            >
              <Edit className="h-4 w-4" aria-hidden="true" />
              <span>{tProducts('editButton')}</span>
            </Link>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              className="flex-1"
              leftIcon={<Edit className="h-4 w-4" aria-hidden="true" />}
            >
              {tProducts('editButton')}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isVerified}
            onClick={() => onRequestDelete(product)}
            className="flex-1"
            leftIcon={<Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />}
          >
            {tProducts('deleteButton')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function VendorProductDesktopRow({
  product,
  locale,
  isVerified,
  onRequestDelete,
}: VendorProductItemProps) {
  const tProducts = useTranslations('vendor.products');
  const selling = computeSellingPrice(product.price, product.discountPercent);
  const stock = stockStatusInfo(product.stockQuantity, locale, tProducts);
  const dateValue = product.flaggedAt || product.createdAt;

  return (
    <tr
      data-vendor-product-id={product.id}
      className="hover:bg-surface-2/60"
    >
      <td className="font-mono text-xs tabular-nums text-text-muted">
        #{product.id}
      </td>
      <td className="max-w-[260px]">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-10 shrink-0 overflow-hidden rounded-[2px] border border-border">
            <ProductImage
              imageUrl={product.imageUrl}
              alt={product.title}
              placeholderAlt={product.title}
              width={80}
              height={64}
            />
          </div>
          <div className="min-w-0">
            <span className="block truncate font-medium text-text">
              {product.title}
            </span>
            {product.isFlagged ? (
              <span className="block truncate text-[11px] text-danger">
                {tProducts('flagReasonNote', {
                  reason: product.flagReason || tProducts('flagNoReason'),
                })}
              </span>
            ) : null}
          </div>
        </div>
      </td>
      <td className="text-text-muted">{product.category.name}</td>
      <td className="text-right font-semibold tabular-nums whitespace-nowrap text-text">
        {formatMoney(selling, locale)}{' '}
        <span className="text-xs font-normal text-text-muted">
          / {product.unit.symbol}
        </span>
      </td>
      <td className="text-right whitespace-nowrap">
        <LedgerStatusLabel label={stock.label} tone={stock.tone} />
      </td>
      <td className="whitespace-nowrap">
        {product.isFlagged ? (
          <LedgerStatusLabel label={tProducts('flaggedBadge')} tone="danger" />
        ) : !isVerified || product.hiddenFromBuyers ? (
          <LedgerStatusLabel label={tProducts('hiddenFromBuyersLabel')} tone="warning" />
        ) : (
          <LedgerStatusLabel label={tProducts('tabs.active')} tone="success" />
        )}
      </td>
      <td className="whitespace-nowrap">
        {dateValue ? (
          <BsDateDisplay value={dateValue} locale={locale} />
        ) : (
          <span className="text-text-muted">—</span>
        )}
      </td>
      <td className="text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          {isVerified ? (
            <Link
              href={`/vendor/products/${product.id}/edit`}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-sm border border-border bg-surface-2 px-2.5 text-xs font-semibold text-text hover:border-primary hover:text-primary"
            >
              <Edit className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tProducts('editButton')}</span>
            </Link>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              leftIcon={<Edit className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {tProducts('editButton')}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isVerified}
            onClick={() => onRequestDelete(product)}
            leftIcon={<Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
          >
            {tProducts('deleteButton')}
          </Button>
        </div>
      </td>
    </tr>
  );
}
