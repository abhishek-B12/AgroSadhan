'use client';

import { Flag, ShieldCheck, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { AdminModerationProduct } from '@/lib/types/admin';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { Button } from '@/components/ui/button';
import {
  ConsoleLedgerTable,
  LedgerStatusLabel,
} from '@/components/ui/ledger-list';

export function AdminModerationLedgerTable({
  items,
  locale,
  onFlag,
  onUnflag,
  onDelete,
}: {
  items: AdminModerationProduct[];
  locale: AppLocale;
  onFlag: (product: AdminModerationProduct) => void;
  onUnflag: (product: AdminModerationProduct) => void;
  onDelete: (product: AdminModerationProduct) => void;
}) {
  const t = useTranslations('admin.moderation');

  return (
    <ConsoleLedgerTable
      caption={t('statusTabsLabel')}
      className="hidden md:block"
    >
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">Product</th>
          <th scope="col">Vendor</th>
          <th scope="col" className="text-right">Price</th>
          <th scope="col" className="text-right">Stock</th>
          <th scope="col">Status</th>
          <th scope="col">Date</th>
          <th scope="col" className="text-right">Action</th>
        </tr>
      </thead>
      <tbody>
        {items.map((product) => (
          <tr
            key={product.id}
            data-admin-product-id={product.id}
            className="hover:bg-surface-2/60"
          >
            <td className="font-mono text-xs tabular-nums text-text-muted">
              #{product.id}
            </td>
            <td className="max-w-[200px]">
              <p className="truncate font-semibold text-text">
                {product.title}
              </p>
              <p className="truncate text-xs text-text-muted">
                {product.category.name}
              </p>
            </td>
            <td className="max-w-[160px] truncate">
              <Link
                href={`/admin/vendors/${product.vendorProfile.userId}`}
                className="text-primary hover:underline"
              >
                {product.vendorProfile.businessName}
              </Link>
            </td>
            <td className="text-right font-semibold tabular-nums whitespace-nowrap text-text">
              {formatMoney(product.price, locale)}
            </td>
            <td className="text-right tabular-nums text-text">
              {formatLocaleNumber(product.stockQuantity, locale, 0)}
            </td>
            <td className="whitespace-nowrap">
              <LedgerStatusLabel
                label={
                  product.isFlagged
                    ? t('statusBadge.flagged')
                    : t('statusBadge.active')
                }
                tone={product.isFlagged ? 'danger' : 'success'}
              />
            </td>
            <td className="whitespace-nowrap">
              {product.flaggedAt || product.createdAt ? (
                <BsDateDisplay
                  value={(product.flaggedAt || product.createdAt)!}
                  locale={locale}
                />
              ) : (
                <span className="text-text-muted">—</span>
              )}
            </td>
            <td className="text-right whitespace-nowrap">
              <div className="inline-flex items-center gap-1.5">
                {product.isFlagged ? (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => onUnflag(product)}
                  >
                    {t('actions.unflag')}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Flag className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
                    onClick={() => onFlag(product)}
                  >
                    {t('actions.flag')}
                  </Button>
                )}
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => onDelete(product)}
                >
                  {t('actions.delete')}
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </ConsoleLedgerTable>
  );
}
