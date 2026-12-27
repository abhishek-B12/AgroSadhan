import { MapPin, ShieldCheck, UserCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import {
  formatDate,
  formatLocaleNumber,
  type AppLocale,
} from '@/lib/formatters';
import { getProfile } from '@/lib/farmer';
import { ALL_SIGNED_IN_ROLES, requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { Badge, Card, CardContent } from '@/components/ui';
import { ProfileEditForm } from '@/components/account/profile-form';
import { SecuritySection } from '@/components/account/security-section';
import {
  verificationStatusKey,
  verificationStatusVariant,
} from '@/components/farmer/status-badges';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tAccount = await getTranslations({ locale, namespace: 'account' });
  return buildPageMetadata({
    locale,
    path: '/account',
    title: tAccount('metaTitle'),
    description: tAccount('metaDescription'),
  });
}

export default async function AccountProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  await requireRole(ALL_SIGNED_IN_ROLES, '/account');

  const [profile, tAccount, tFarmer, tPortals] = await Promise.all([
    getProfile(),
    getTranslations('account'),
    getTranslations('farmer'),
    getTranslations('portals'),
  ]);

  const municipalityName = profile.ward?.municipality?.name ?? null;
  const districtObj = profile.ward?.municipality?.district;
  const districtName =
    districtObj && typeof districtObj === 'object' ? districtObj.name : null;
  const provinceName =
    districtObj && typeof districtObj === 'object'
      ? districtObj.province?.name
      : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            {tPortals('account.title')}
          </h1>
          <p className="mt-1 text-sm text-text-muted">{tAccount('subtitle')}</p>
        </div>
        <Badge variant="info">{profile.role}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <UserCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>{tAccount('identityHeading')}</span>
            </h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex flex-wrap justify-between gap-2 border-b border-border/60 pb-2">
                <dt className="text-text-muted">{tAccount('nameLabel')}</dt>
                <dd className="font-semibold text-text">{profile.name}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 border-b border-border/60 pb-2">
                <dt className="text-text-muted">{tAccount('emailLabel')}</dt>
                <dd className="break-all font-medium text-text">
                  {profile.email}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                <dt className="text-text-muted">{tAccount('phoneLabel')}</dt>
                <dd className="flex items-center gap-2 font-medium text-text">
                  <span>{profile.phone}</span>
                  <Badge variant={profile.isVerified ? 'success' : 'warning'}>
                    {profile.isVerified
                      ? tFarmer('phoneVerified')
                      : tFarmer('phoneUnverified')}
                  </Badge>
                </dd>
              </div>
              {profile.role === 'FARMER' ? (
                <div className="flex flex-wrap justify-between gap-2 border-b border-border/60 pb-2">
                  <dt className="text-text-muted">
                    {tAccount('citizenshipLabel')}
                  </dt>
                  <dd className="font-medium text-text">
                    {profile.citizenshipNumber || tAccount('notProvided')}
                  </dd>
                </div>
              ) : null}
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-text-muted">
                  {tAccount('memberSinceLabel')}
                </dt>
                <dd className="font-medium text-text">
                  {profile.createdAt
                    ? formatDate(profile.createdAt, appLocale)
                    : '—'}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <ShieldCheck
                className="h-5 w-5 text-primary"
                aria-hidden="true"
              />
              <span>{tAccount('verificationHeading')}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={verificationStatusVariant(profile.verificationStatus)}
              >
                {tFarmer(verificationStatusKey(profile.verificationStatus))}
              </Badge>
              {profile.verifiedAt ? (
                <span className="text-xs text-text-muted">
                  {tAccount('reviewedOn', {
                    date: formatDate(profile.verifiedAt, appLocale),
                  })}
                </span>
              ) : null}
            </div>
            {profile.verificationNotes ? (
              <p className="rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-text">
                {profile.verificationNotes}
              </p>
            ) : (
              <p className="text-sm text-text-muted">
                {tAccount('noVerificationNotes')}
              </p>
            )}

            <div className="border-t border-border pt-3">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-text">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{tAccount('locationHeading')}</span>
              </h3>
              {profile.ward && municipalityName ? (
                <p className="mt-1 text-sm text-text-muted">
                  {municipalityName},{' '}
                  {tAccount('wardValue', {
                    ward: formatLocaleNumber(
                      profile.ward.wardNumber,
                      appLocale,
                    ),
                  })}
                  {districtName && provinceName
                    ? ` · ${districtName}, ${provinceName}`
                    : ''}
                </p>
              ) : (
                <p className="mt-1 text-sm text-text-muted">
                  {tAccount('noWardAssigned')}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <h2 className="text-lg font-bold text-text">
            {tAccount('editHeading')}
          </h2>
          <ProfileEditForm
            initialName={profile.name}
            initialCitizenshipNumber={profile.citizenshipNumber}
            isFarmer={profile.role === 'FARMER'}
          />
        </CardContent>
      </Card>

      <SecuritySection />
    </div>
  );
}
