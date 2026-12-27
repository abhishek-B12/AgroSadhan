'use client';

import { useTranslations } from 'next-intl';
import { TotalsStrip } from '@/components/ui/totals-strip';
import { type AppLocale } from '@/lib/formatters';
import type { AdminOverviewStats } from '@/lib/types/admin';

export interface AdminOverviewCardsProps {
  stats: AdminOverviewStats;
  categoriesCount: number;
  openInvitesCount: number;
  locale: AppLocale;
}

export function AdminOverviewCards({
  stats,
  categoriesCount,
  openInvitesCount,
  locale,
}: AdminOverviewCardsProps) {
  const t = useTranslations('admin.overview');
  const totalAccounts =
    stats.officersCount +
    stats.discoveredFarmers +
    stats.discoveredVendors +
    stats.discoveredAdmins;

  return (
    <div className="space-y-4">
      <TotalsStrip
        ariaLabel={t('metaTitle')}
        locale={locale}
        items={[
          {
            label: t('cards.accounts.title'),
            value: totalAccounts,
            href: '/admin/users',
          },
          {
            label: t('cards.officers.title'),
            value: stats.officersCount,
            href: '/admin/officers',
          },
          {
            label: t('cards.vendors.title'),
            value: stats.discoveredVendors,
            href: '/admin/vendors',
          },
          {
            label: t('cards.pendingVerifications.title'),
            value: stats.pendingVerifications,
            tone: stats.pendingVerifications > 0 ? 'warning' : 'success',
            href: '/officer/verifications',
          },
          {
            label: t('cards.activeSchemes.title'),
            value: stats.activeSchemes,
            href: '/officer/schemes',
          },
          {
            label: t('cards.categories.title'),
            value: categoriesCount,
            href: '/admin/categories',
          },
          {
            label: t('cards.products.title'),
            value: stats.totalProducts,
            href: '/admin/moderation',
          },
          {
            label: t('cards.flaggedProducts.title'),
            value: stats.flaggedProducts,
            tone: stats.flaggedProducts > 0 ? 'danger' : 'default',
            href: '/admin/moderation?status=flagged',
          },
        ]}
      />

      {openInvitesCount > 0 ? (
        <p className="text-xs text-text-muted">
          {t('cards.officers.hint', { invites: openInvitesCount })}
        </p>
      ) : null}
    </div>
  );
}
