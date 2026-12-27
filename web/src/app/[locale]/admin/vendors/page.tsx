import { getTranslations } from 'next-intl/server';
import { AdminVendorsView } from '@/components/admin/admin-vendors-view';
import { getAdminVendorsDirectory } from '@/lib/admin';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'admin.vendors' });
  return buildPageMetadata({
    locale,
    path: '/admin/vendors',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function AdminVendorsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  await requireRole(['ADMIN'], '/admin/vendors');
  const [t, vendors] = await Promise.all([
    getTranslations('admin.vendors'),
    getAdminVendorsDirectory(),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {t('title')}
        </h1>
        <p className="text-sm text-text-muted">{t('subtitle')}</p>
      </div>

      <AdminVendorsView vendors={vendors} locale={appLocale} />
    </div>
  );
}
