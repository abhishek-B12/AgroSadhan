import { AlertCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import {
  parsePositiveIntParam,
  type RawSearchParams,
} from '@/lib/catalog-query';
import { getMyNotifications } from '@/lib/farmer';
import type { AppLocale } from '@/lib/formatters';
import { ALL_SIGNED_IN_ROLES, requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { NotificationsList } from '@/components/account/notifications-list';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tNotif = await getTranslations({
    locale,
    namespace: 'notifications',
  });
  return buildPageMetadata({
    locale,
    path: '/account/notifications',
    title: tNotif('metaTitle'),
    description: tNotif('metaDescription'),
  });
}

export default async function AccountNotificationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const [user, resolvedSearch, tNotif] = await Promise.all([
    requireRole(ALL_SIGNED_IN_ROLES, '/account/notifications'),
    searchParams,
    getTranslations('notifications'),
  ]);

  const rawPage = Array.isArray(resolvedSearch.page)
    ? resolvedSearch.page[0]
    : resolvedSearch.page;
  const page = rawPage ? (parsePositiveIntParam(rawPage) ?? 1) : 1;

  const data = await getMyNotifications(page, 12).catch(() => null);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tNotif('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tNotif('subtitle')}</p>
      </div>

      {data === null ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <AlertCircle
            className="h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <span>{tNotif('loadError')}</span>
        </div>
      ) : (
        <NotificationsList
          key={data.pagination.page}
          initialItems={data.items}
          pagination={data.pagination}
          locale={appLocale}
          viewerRole={user.role}
        />
      )}
    </div>
  );
}
