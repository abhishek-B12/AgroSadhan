import { Link } from '@/i18n/navigation';
import type { CatalogProduct } from '@/lib/catalog';
import { computeSellingPrice } from '@/lib/catalog-query';
import { formatMoney, type AppLocale } from '@/lib/formatters';
import { productImageSrc } from '@/lib/product-image';

export interface ProductCardLabels {
  stockIn: string;
  stockLow: (count: number) => string;
  stockOut: string;
  discountBadge: (percent: number) => string;
  perUnit: (unit: string) => string;
  wardFormat: (municipality: string, ward: number) => string;
  imageAlt: (title: string) => string;
  placeholderAlt: (title: string) => string;
}

export interface ProductCardProps {
  product: CatalogProduct;
  locale: AppLocale;
  labels: ProductCardLabels;
  priority?: boolean;
}

export function ProductCard({
  product,
  locale,
  labels,
  priority = false,
}: ProductCardProps) {
  const safeImg = productImageSrc(product.imageUrl);
  const sellingPrice = computeSellingPrice(
    product.price,
    product.discountPercent,
  );
  const hasDiscount = product.discountPercent > 0;
  const stockText =
    product.stockQuantity <= 0
      ? labels.stockOut
      : product.stockQuantity < 10
        ? labels.stockLow(product.stockQuantity)
        : labels.stockIn;

  const ward = product.vendorProfile.user.ward;
  const locationText = ward
    ? labels.wardFormat(ward.municipality.name, ward.wardNumber)
    : null;

  return (
    <Link
      href={`/marketplace/${product.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-[6px] border border-border bg-surface hover:border-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="aspect-[4/3] w-full overflow-hidden border-b border-border bg-surface-2">
        {safeImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={safeImg}
            alt={labels.imageAlt(product.title)}
            loading={priority ? 'eager' : 'lazy'}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-4 text-center">
            <span className="text-sm font-medium text-text-muted">
              {product.category.name}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2 text-xs text-text-muted">
          <span className="truncate">{product.category.name}</span>
          <span className="shrink-0">{stockText}</span>
        </div>

        <h3 className="line-clamp-2 text-base font-semibold leading-snug text-text underline-offset-4 group-hover:text-primary group-hover:underline">
          {product.title}
        </h3>

        <div className="mt-auto pt-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-mono text-base font-semibold tabular-nums text-text">
              {formatMoney(sellingPrice, locale)}
            </span>
            {hasDiscount ? (
              <s className="font-mono text-xs tabular-nums text-text-muted">
                {formatMoney(product.price, locale)}
              </s>
            ) : null}
            <span className="text-xs text-text-muted">
              {labels.perUnit(product.unit.symbol)}
            </span>
          </div>
          <p className="mt-1 truncate text-xs text-text-muted">
            {product.vendorProfile.businessName}
            {locationText ? ` · ${locationText}` : ''}
          </p>
        </div>
      </div>
    </Link>
  );
}
