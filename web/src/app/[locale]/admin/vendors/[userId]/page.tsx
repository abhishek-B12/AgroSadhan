import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AdminVendorDetail } from '@/components/admin/admin-vendor-detail';
import { getAdminVendorDetail } from '@/lib/admin';
import { parsePositiveIntParam, type RawSearchParams } from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; userId: string }>;
}) {
  const { locale, userId } = await params;
  const t = await getTranslations({
    locale,
    namespace: 'admin.vendors.detail',
  });
  return buildPageMetadata({
    locale,
    path: `/admin/vendors/${userId}`,
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function AdminVendorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; userId: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale, userId: rawUserId } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const vendorUserId = parsePositiveIntParam(rawUserId);
  if (!vendorUserId) {
    notFound();
  }

  const resolvedSearch = await searchParams;
  const rawPage = Array.isArray(resolvedSearch.page)
    ? resolvedSearch.page[0]
    : resolvedSearch.page;
  const page = rawPage ? (parsePositiveIntParam(rawPage) ?? 1) : 1;

  await requireRole(['ADMIN'], `/admin/vendors/${vendorUserId}`);
  const [t, detail] = await Promise.all([
    getTranslations('admin.vendors.detail'),
    getAdminVendorDetail(vendorUserId, page),
  ]);

  if (!detail.vendor && detail.productsResult.items.length === 0) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {t('title')}
        </h1>
        <p className="text-sm text-text-muted">{t('subtitle')}</p>
      </div>

      <AdminVendorDetail
        vendorUserId={vendorUserId}
        vendor={detail.vendor}
        productsResult={detail.productsResult}
        locale={appLocale}
      />
    </div>
  );
}
