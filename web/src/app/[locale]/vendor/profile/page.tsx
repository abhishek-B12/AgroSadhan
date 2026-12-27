import { Bell, ShieldCheck, Store, UserCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getProfile } from '@/lib/farmer';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { getVendorProfile } from '@/lib/vendor';
import { Badge, Card, CardContent } from '@/components/ui';
import {
  verificationStatusKey,
  verificationStatusVariant,
} from '@/components/farmer/status-badges';
import { VendorProfileForm } from '@/components/vendor/vendor-profile-form';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tProfile = await getTranslations({
    locale,
    namespace: 'vendor.profile',
  });
  return buildPageMetadata({
    locale,
    path: '/vendor/profile',
    title: tProfile('metaTitle'),
    description: tProfile('metaDescription'),
  });
}

export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  await requireRole(['VENDOR'], '/vendor/profile');

  const [userProfile, vendorProfile, tProfile, tVerif] = await Promise.all([
    getProfile(),
    getVendorProfile(),
    getTranslations('vendor.profile'),
    getTranslations('documents.verification'),
  ]);

  const municipalityName =
    userProfile.ward?.municipality?.name ??
    vendorProfile.user?.ward?.municipality?.name ??
    null;
  const wardNumber =
    userProfile.ward?.wardNumber ?? vendorProfile.user?.ward?.wardNumber ?? null;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            {tProfile('title')}
          </h1>
          <p className="mt-1 text-sm text-text-muted">{tProfile('subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/account"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-text hover:border-primary hover:text-primary"
          >
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            <span>{tProfile('accountSettingsLink')}</span>
          </Link>
          <Link
            href="/account/notifications"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-text hover:border-primary hover:text-primary"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span>{tProfile('notificationsLink')}</span>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <ShieldCheck
                className="h-5 w-5 text-primary"
                aria-hidden="true"
              />
              <span>{tProfile('accountReadOnlyHeading')}</span>
            </h2>
            <Badge
              variant={verificationStatusVariant(userProfile.verificationStatus)}
            >
              {tVerif(
                `statuses.${verificationStatusKey(userProfile.verificationStatus)}`,
              )}
            </Badge>
          </div>

          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-text-muted">{tProfile('ownerNameLabel')}</dt>
              <dd className="font-semibold text-text">{userProfile.name}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{tProfile('emailLabel')}</dt>
              <dd className="break-all font-medium text-text">
                {userProfile.email}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">{tProfile('phoneLabel')}</dt>
              <dd className="font-medium text-text">{userProfile.phone}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{tProfile('locationLabel')}</dt>
              <dd className="font-medium text-text">
                {municipalityName && wardNumber !== null
                  ? tProfile('wardLocationValue', {
                      municipality: municipalityName,
                      ward: formatLocaleNumber(wardNumber, appLocale),
                    })
                  : tProfile('noLocation')}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-text">
            <Store className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{tProfile('shopFormHeading')}</span>
          </h2>
          <VendorProfileForm
            initialBusinessName={vendorProfile.businessName}
            initialPanNumber={vendorProfile.panNumber}
            initialShopAddress={vendorProfile.shopAddress}
            initialDescription={vendorProfile.description ?? ''}
            isVerified={userProfile.verificationStatus === 'VERIFIED'}
          />
        </CardContent>
      </Card>
    </div>
  );
}
