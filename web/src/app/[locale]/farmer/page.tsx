import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getMyClaims, getMyDocuments, getProfile } from '@/lib/farmer';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { SetWardLazy } from '@/components/farmer/set-ward-lazy';
import {
  claimStatusKey,
  verificationStatusKey,
} from '@/components/farmer/status-badges';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tOverview = await getTranslations({
    locale,
    namespace: 'farmer.overview',
  });
  return buildPageMetadata({
    locale,
    path: '/farmer',
    title: tOverview('metaTitle'),
    description: tOverview('metaDescription'),
  });
}

export default async function FarmerOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  await requireRole(['FARMER'], '/farmer');

  const [profile, documents, claims, tOverview, tFarmer, tVerif, tDocs] =
    await Promise.all([
      getProfile(),
      getMyDocuments(),
      getMyClaims(),
      getTranslations('farmer.overview'),
      getTranslations('farmer'),
      getTranslations('documents.verification'),
      getTranslations('documents.types'),
    ]);

  const municipalityName = profile.ward?.municipality.name ?? null;
  const wardNumber = profile.ward?.wardNumber ?? null;
  const hasCitizenship = documents.some((d) => d.type === 'CITIZENSHIP');
  const hasLand = documents.some((d) => d.type === 'LAND_CERTIFICATE');
  const missingDocs = !hasCitizenship || !hasLand;
  const pendingClaims = claims.filter((c) => c.status === 'PENDING').length;

  const statusLine = tVerif(
    `statuses.${verificationStatusKey(profile.verificationStatus)}`,
  );

  const nextAction =
    municipalityName === null
      ? null
      : missingDocs || profile.verificationStatus !== 'VERIFIED'
        ? {
            href: '/farmer/documents',
            label: tOverview('uploadDocumentsBtn'),
          }
        : {
            href: '/subsidies',
            label: tOverview('browseSubsidiesBtn'),
          };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* One line of status in words + single next action */}
      <section className="space-y-3 border-b border-border pb-6">
        <p className="text-sm text-text-muted">{profile.name}</p>
        <h1 className="font-display text-2xl font-semibold text-text sm:text-3xl">
          {statusLine}
        </h1>
        <p className="text-sm text-text-muted">
          {tVerif(`nextSteps.FARMER.${profile.verificationStatus}`)}
        </p>
        {profile.verificationNotes ? (
          <p className="border-l-2 border-border pl-3 text-sm text-text">
            {profile.verificationNotes}
          </p>
        ) : null}
        {nextAction ? (
          <div className="pt-1">
            <Link
              href={nextAction.href}
              className="inline-flex min-h-[48px] items-center rounded-[4px] bg-primary px-4 text-sm font-medium text-primary-contrast hover:bg-primary-hover"
            >
              {nextAction.label}
            </Link>
          </div>
        ) : null}
      </section>

      {/* Registered ward */}
      <section className="space-y-2 border-b border-border pb-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
          {tOverview('wardHeading')}
        </h2>
        {municipalityName && wardNumber !== null ? (
          <p className="text-sm font-medium text-text">
            {municipalityName},{' '}
            {tOverview('wardLabel', {
              ward: formatLocaleNumber(wardNumber, appLocale),
            })}
          </p>
        ) : (
          <SetWardLazy />
        )}
      </section>

      {/* Document list */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-text">
            {tOverview('documentsHeading')}
          </h2>
          <Link
            href="/farmer/documents"
            className="inline-flex min-h-[48px] items-center text-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tOverview('manageDocumentsLink')}
          </Link>
        </div>
        {documents.length === 0 ? (
          <p className="border-y border-border py-4 text-sm text-text-muted">
            {tOverview('noDocumentsYet')}
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border text-sm">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2.5"
              >
                <span className="font-medium text-text">
                  {tDocs(doc.type)}
                  <span className="ml-2 text-xs font-normal text-text-muted">
                    {doc.originalName}
                  </span>
                </span>
                <BsDateDisplay value={doc.createdAt} locale={appLocale} className="text-right text-xs" />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent claims summary */}
      <section className="space-y-3 border-t border-border pt-6">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-text">
            {tOverview('claimsHeading')}
            {pendingClaims > 0 ? (
              <span className="ml-2 font-mono text-xs font-normal text-text-muted">
                ({formatLocaleNumber(pendingClaims, appLocale)} {tFarmer('claimStatus.pending')})
              </span>
            ) : null}
          </h2>
          <Link
            href="/farmer/claims"
            className="inline-flex min-h-[48px] items-center text-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tOverview('viewAllClaimsLink')}
          </Link>
        </div>
        {claims.length === 0 ? (
          <p className="py-2 text-sm text-text-muted">
            {tOverview('noClaimsYet')}
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border text-sm">
            {claims.slice(0, 4).map((claim) => (
              <li
                key={claim.id}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2.5"
              >
                <span className="font-medium text-text">
                  {claim.scheme.title}
                </span>
                <span className="text-xs text-text-muted">
                  {tFarmer(claimStatusKey(claim.status))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
