import { getTranslations } from 'next-intl/server';
import type { CatalogProduct } from '@/lib/catalog';
import type { AppLocale } from '@/lib/formatters';
import { buildProductCardLabels } from './catalog-labels';
import { ProductCard } from './product-card';

export async function ProductGrid({
  products,
  locale,
}: {
  products: CatalogProduct[];
  locale: AppLocale;
}) {
  const tProduct = await getTranslations('catalog.product');
  const labels = buildProductCardLabels(tProduct);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          locale={locale}
          labels={labels}
          priority={index < 4}
        />
      ))}
    </div>
  );
}
