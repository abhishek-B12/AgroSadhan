import { getTranslations } from 'next-intl/server';
import { VerificationCard } from '@/components/documents/verification-card';
import { ConsolePageHeader } from '@/components/ui/console-shell';
import { TotalsStrip } from '@/components/ui/totals-strip';
import { VendorOverviewBottomSections } from '@/components/vendor/vendor-overview-sections';
import { Link } from '@/i18n/navigation';
import { getProfile } from '@/lib/farmer';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { getFlaggedProductsCount, getVendorDashboard } from '@/lib/vendor';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tOverview = await getTranslations({
    locale,
    namespace: 'vendor.overview',
  });
  return buildPageMetadata({
    locale,
    path: '/vendor',
    title: tOverview('metaTitle'),
    description: tOverview('metaDescription'),
  });
}

export default async function VendorOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  await requireRole(['VENDOR'], '/vendor');

  const [profile, dashboard, flaggedCount, tPortals, tOverview] =
    await Promise.all([
      getProfile(),
      getVendorDashboard().catch(() => null),
      getFlaggedProductsCount().catch(() => 0),
      getTranslations('portals'),
      getTranslations('vendor.overview'),
    ]);

  const isVerified = profile.verificationStatus === 'VERIFIED';
  const businessName =
    dashboard?.vendorProfile.businessName ||
    profile.vendorProfile?.businessName ||
    profile.name;

  const stats = dashboard?.stats ?? {
    totalProducts: 0,
    inStockProducts: 0,
    outOfStockProducts: 0,
    lowStockAlertCount: 0,
  };

  return (
    <div className="space-y-6 px-4 py-6 lg:px-0">
      <ConsolePageHeader
        title={tPortals('vendor.title')}
        statusLine={businessName}
        primaryAction={
          isVerified ? (
            <Link
              href="/vendor/products/new"
              className="inline-flex min-h-[40px] items-center rounded-[4px] bg-primary px-4 text-sm font-medium text-primary-contrast hover:bg-primary-hover"
            >
              {tOverview('addProductAction')}
            </Link>
          ) : (
            <>
              <button
                type="button"
                disabled
                className="inline-flex min-h-[40px] cursor-not-allowed items-center rounded-[4px] border border-border bg-surface-2 px-4 text-sm font-medium text-text-muted opacity-60"
              >
                {tOverview('addProductAction')}
              </button>
              <Link
                href="/vendor/documents"
                className="inline-flex min-h-[40px] items-center rounded-[4px] bg-primary px-4 text-sm font-medium text-primary-contrast hover:bg-primary-hover"
              >
                {tOverview('uploadDocAction')}
              </Link>
            </>
          )
        }
      />

      {!isVerified && profile.verificationStatus === 'PENDING_VERIFICATION' && stats.totalProducts > 0 ? (
        <div
          role="status"
          className="rounded-[4px] border border-warning/50 bg-warning-soft px-4 py-2.5 text-sm font-medium text-text"
        >
          {tOverview('hiddenFromBuyersBanner')}
        </div>
      ) : null}

      {flaggedCount > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-danger/50 bg-danger-soft px-4 py-2.5 text-sm text-text"
        >
          <span>
            {tOverview('flaggedBanner', {
              count: formatLocaleNumber(flaggedCount, appLocale),
            })}
          </span>
          <Link
            href="/vendor/products?status=flagged"
            className="font-medium text-danger underline underline-offset-4"
          >
            {tOverview('viewFlaggedLink')}
          </Link>
        </div>
      ) : null}

      <TotalsStrip
        ariaLabel={tOverview('statsHeading')}
        locale={appLocale}
        items={[
          {
            label: tOverview('statTotal'),
            value: stats.totalProducts,
            href: '/vendor/products',
          },
          {
            label: tOverview('statInStock'),
            value: stats.inStockProducts,
            tone: 'success',
            href: '/vendor/products',
          },
          {
            label: tOverview('statOutOfStock'),
            value: stats.outOfStockProducts,
            tone: stats.outOfStockProducts > 0 ? 'danger' : 'default',
            href: '/vendor/products',
          },
          {
            label: tOverview('statLowStock'),
            value: stats.lowStockAlertCount,
            tone: stats.lowStockAlertCount > 0 ? 'warning' : 'default',
            href: '/vendor/products',
          },
        ]}
      />

      <VerificationCard
        role="VENDOR"
        status={profile.verificationStatus}
        isPhoneVerified={profile.isVerified}
        verificationNotes={profile.verificationNotes}
        verifiedAt={profile.verifiedAt}
        locale={appLocale}
        documentsHref="/vendor/documents"
      />

      <VendorOverviewBottomSections
        lowStockItems={dashboard?.lowStockItems ?? []}
        categoriesSummary={dashboard?.categoriesSummary ?? []}
        recentProducts={dashboard?.recentProducts ?? []}
        locale={appLocale}
      />
    </div>
  );
}
