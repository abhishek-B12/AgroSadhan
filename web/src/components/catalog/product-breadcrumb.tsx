import { Link } from '@/i18n/navigation';

export interface ProductBreadcrumbProps {
  ariaLabel: string;
  homeLabel: string;
  marketplaceLabel: string;
  categoryId: number;
  categoryName: string;
  productTitle: string;
}

export function ProductBreadcrumb({
  ariaLabel,
  homeLabel,
  marketplaceLabel,
  categoryId,
  categoryName,
  productTitle,
}: ProductBreadcrumbProps) {
  return (
    <nav aria-label={ariaLabel} className="text-sm text-text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center hover:text-primary"
          >
            {homeLabel}
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link
            href="/marketplace"
            className="inline-flex min-h-[44px] items-center hover:text-primary"
          >
            {marketplaceLabel}
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link
            href={`/marketplace?categoryId=${categoryId}`}
            className="inline-flex min-h-[44px] items-center hover:text-primary"
          >
            {categoryName}
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="font-semibold text-text">
          {productTitle}
        </li>
      </ol>
    </nav>
  );
}
