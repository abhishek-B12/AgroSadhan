import { AlertTriangle, Layers, Package } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { computeSellingPrice } from '@/lib/catalog-query';
import {
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type {
  VendorCategorySummary,
  VendorLowStockItem,
  VendorProduct,
} from '@/lib/types/vendor';
import { Badge, Card, CardContent } from '@/components/ui';

export async function VendorOverviewBottomSections({
  lowStockItems,
  categoriesSummary,
  recentProducts,
  locale,
}: {
  lowStockItems: VendorLowStockItem[];
  categoriesSummary: VendorCategorySummary[];
  recentProducts: VendorProduct[];
  locale: AppLocale;
}) {
  const [tOverview, tProducts] = await Promise.all([
    getTranslations('vendor.overview'),
    getTranslations('vendor.products'),
  ]);

  const maxCategoryCount = categoriesSummary.reduce(
    (max, item) => Math.max(max, item.productCount),
    0,
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <AlertTriangle
                className="h-5 w-5 text-warning"
                aria-hidden="true"
              />
              <span>{tOverview('lowStockHeading')}</span>
            </h2>

            {lowStockItems.length === 0 ? (
              <p className="text-sm text-text-muted">
                {tOverview('noLowStock')}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {lowStockItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold text-text">
                        {item.title}
                      </p>
                      <p className="text-xs text-text-muted">
                        {tOverview('stockLeftLabel', {
                          count: formatLocaleNumber(item.stockQuantity, locale),
                          unit: item.unit.symbol,
                        })}
                      </p>
                    </div>
                    <Link
                      href={`/vendor/products/${item.id}/edit`}
                      className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3 text-xs font-semibold text-primary hover:border-primary"
                    >
                      {tOverview('editListingLink')}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>{tOverview('categoriesHeading')}</span>
            </h2>

            {categoriesSummary.length === 0 ? (
              <p className="text-sm text-text-muted">
                {tOverview('noCategoriesYet')}
              </p>
            ) : (
              <ul className="space-y-3">
                {categoriesSummary.map((cat) => {
                  const widthPct =
                    maxCategoryCount > 0
                      ? Math.max(
                          8,
                          Math.round(
                            (cat.productCount / maxCategoryCount) * 100,
                          ),
                        )
                      : 0;
                  return (
                    <li key={cat.categoryId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-text">
                          {cat.categoryName}
                        </span>
                        <span className="shrink-0 font-semibold text-text-muted">
                          {tOverview('categoryCountLabel', {
                            count: formatLocaleNumber(cat.productCount, locale),
                          })}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <Package className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>{tOverview('recentProductsHeading')}</span>
            </h2>
            <Link
              href="/vendor/products"
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary hover:underline"
            >
              {tOverview('viewAllProductsLink')}
            </Link>
          </div>

          {recentProducts.length === 0 ? (
            <p className="text-sm text-text-muted">
              {tOverview('noRecentProducts')}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {recentProducts.map((product) => {
                const selling = computeSellingPrice(
                  product.price,
                  product.discountPercent,
                );
                const stockVariant =
                  product.stockQuantity <= 0
                    ? 'danger'
                    : product.stockQuantity < 10
                      ? 'warning'
                      : 'success';
                const stockLabel =
                  product.stockQuantity <= 0
                    ? tProducts('stockOut')
                    : product.stockQuantity < 10
                      ? tProducts('stockLow', {
                          count: formatLocaleNumber(
                            product.stockQuantity,
                            locale,
                          ),
                        })
                      : tProducts('stockIn', {
                          count: formatLocaleNumber(
                            product.stockQuantity,
                            locale,
                          ),
                        });

                return (
                  <li
                    key={product.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-sm font-semibold text-text">
                          {product.title}
                        </p>
                        {product.isFlagged ? (
                          <Badge variant="danger">
                            {tProducts('flaggedBadge')}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-text-muted">
                        {product.category.name} ·{' '}
                        {formatMoney(selling, locale)} / {product.unit.symbol}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant={stockVariant}>{stockLabel}</Badge>
                      <Link
                        href={`/vendor/products/${product.id}/edit`}
                        className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface-2 px-3 text-xs font-semibold text-text hover:border-primary hover:text-primary"
                      >
                        {tOverview('editListingLink')}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
