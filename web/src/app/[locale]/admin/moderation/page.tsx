import { getTranslations } from 'next-intl/server';
import { AdminModerationView } from '@/components/admin/admin-moderation-view';
import { getAdminProducts } from '@/lib/admin';
import { parsePositiveIntParam, type RawSearchParams } from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import type { AdminProductsStatusFilter } from '@/lib/types/admin';

function resolveStatusFilter(raw: string | undefined): AdminProductsStatusFilter {
  if (raw === 'flagged' || raw === 'active' || raw === 'all') {
    return raw;
  }
  return 'all';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'admin.moderation' });
  return buildPageMetadata({
    locale,
    path: '/admin/moderation',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function AdminModerationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  await requireRole(['ADMIN'], '/admin/moderation');
  const [t, resolvedSearch] = await Promise.all([
    getTranslations('admin.moderation'),
    searchParams,
  ]);

  const rawStatus = Array.isArray(resolvedSearch.status)
    ? resolvedSearch.status[0]
    : resolvedSearch.status;
  const rawSearch = Array.isArray(resolvedSearch.search)
    ? resolvedSearch.search[0]
    : resolvedSearch.search;
  const rawPage = Array.isArray(resolvedSearch.page)
    ? resolvedSearch.page[0]
    : resolvedSearch.page;

  const status = resolveStatusFilter(rawStatus);
  const search = rawSearch?.trim() ?? '';
  const page = rawPage ? (parsePositiveIntParam(rawPage) ?? 1) : 1;

  const result = await getAdminProducts({
    status,
    search: search || undefined,
    page,
    limit: 12,
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {t('title')}
        </h1>
        <p className="text-sm text-text-muted">{t('subtitle')}</p>
      </div>

      <AdminModerationView
        result={result}
        currentStatus={status}
        currentSearch={search}
        locale={appLocale}
      />
    </div>
  );
}
