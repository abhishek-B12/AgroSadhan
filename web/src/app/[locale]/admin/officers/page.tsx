import { getTranslations } from 'next-intl/server';
import { AdminOfficersView } from '@/components/admin/admin-officers-view';
import { getAdminOfficersData } from '@/lib/admin';
import { getMunicipalities } from '@/lib/catalog';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'admin.officers' });
  return buildPageMetadata({
    locale,
    path: '/admin/officers',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function AdminOfficersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  await requireRole(['ADMIN'], '/admin/officers');
  const [t, data, municipalities] = await Promise.all([
    getTranslations('admin.officers'),
    getAdminOfficersData(),
    getMunicipalities().catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {t('title')}
        </h1>
        <p className="text-sm text-text-muted">{t('subtitle')}</p>
      </div>

      <AdminOfficersView
        officers={data.officers}
        invites={data.invites}
        municipalities={municipalities}
        demoMode={data.demoMode}
        locale={appLocale}
      />
    </div>
  );
}
