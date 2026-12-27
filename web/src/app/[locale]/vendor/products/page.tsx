import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { parsePositiveIntParam, type RawSearchParams } from '@/lib/catalog-query';
import { getProfile } from '@/lib/farmer';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { getMyProducts } from '@/lib/vendor';
import { Button } from '@/components/ui';
import {
  VendorProductsList,
  type VendorProductsFilterStatus,
} from '@/components/vendor/vendor-products-list';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tProducts = await getTranslations({
    locale,
    namespace: 'vendor.products',
  });
  return buildPageMetadata({
    locale,
    path: '/vendor/products',
    title: tProducts('metaTitle'),
    description: tProducts('metaDescription'),
  });
}

function parseStatusParam(raw: RawSearchParams): VendorProductsFilterStatus {
  const value = Array.isArray(raw.status) ? raw.status[0] : raw.status;
  if (value === 'active' || value === 'flagged') {
    return value;
  }
  return 'all';
}

export default async function VendorProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const [{ locale }, rawParams] = await Promise.all([params, searchParams]);
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  await requireRole(['VENDOR'], '/vendor/products');

  const rawPage = Array.isArray(rawParams.page)
    ? rawParams.page[0]
    : rawParams.page;
  const page = parsePositiveIntParam(rawPage ?? '') ?? 1;
  const initialStatus = parseStatusParam(rawParams);

  const [profile, productsResult, tProducts] = await Promise.all([
    getProfile(),
    getMyProducts(page, 12).catch(() => ({
      items: [],
      pagination: { total: 0, page, limit: 12, totalPages: 0 },
    })),
    getTranslations('vendor.products'),
  ]);

  const isVerified = profile.verificationStatus === 'VERIFIED';

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            {tProducts('title')}
          </h1>
          <p className="mt-1 text-sm text-text-muted">{tProducts('subtitle')}</p>
        </div>

        {isVerified ? (
          <Link
            href="/vendor/products/new"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{tProducts('addProductButton')}</span>
          </Link>
        ) : (
          <Button
            type="button"
            disabled
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            {tProducts('addProductButton')}
          </Button>
        )}
      </div>

      <VendorProductsList
        initialItems={productsResult.items}
        pagination={productsResult.pagination}
        initialStatus={initialStatus}
        isVerified={isVerified}
        locale={appLocale}
      />
    </div>
  );
}
