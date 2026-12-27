import { ArrowUpRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { AdminOverviewCards } from '@/components/admin/admin-overview-cards';
import { Link } from '@/i18n/navigation';
import { getAdminOverviewData } from '@/lib/admin';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tOverview = await getTranslations({
    locale,
    namespace: 'admin.overview',
  });
  return buildPageMetadata({
    locale,
    path: '/admin',
    title: tOverview('metaTitle'),
    description: tOverview('metaDescription'),
  });
}

export default async function AdminOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  const session = await requireRole(['ADMIN'], '/admin');
  const [tPortals, tOverview, data] = await Promise.all([
    getTranslations('portals'),
    getTranslations('admin.overview'),
    getAdminOverviewData(),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            {tPortals('admin.title')}
          </h1>
          <p className="text-sm text-text-muted">
            {tOverview('welcome', { name: session.name })}
          </p>
        </div>

        <Link
          href="/officer"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border bg-surface px-4 text-sm font-semibold text-text transition-colors hover:bg-surface-2"
        >
          <span>{tOverview('officerConsoleLink')}</span>
          <ArrowUpRight className="h-4 w-4 text-primary" aria-hidden="true" />
        </Link>
      </div>

      <AdminOverviewCards
        stats={data.stats}
        categoriesCount={data.categoriesCount}
        openInvitesCount={data.openInvitesCount}
        locale={appLocale}
      />
    </div>
  );
}
