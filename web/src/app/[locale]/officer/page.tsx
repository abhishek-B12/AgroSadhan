import { AlertCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { getMunicipalities } from '@/lib/catalog';
import {
  parsePositiveIntParam,
  type RawSearchParams,
} from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import {
  getOfficerDashboard,
  getOfficerSchemes,
  resolveOfficerMunicipalityContext,
} from '@/lib/officer';
import { MunicipalityContextBar } from '@/components/officer/municipality-context-bar';
import { OfficerOverviewSections } from '@/components/officer/officer-overview-cards';
import { OfficerPhoneBlockedNotice } from '@/components/officer/officer-phone-blocked';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tOverview = await getTranslations({
    locale,
    namespace: 'officer.overview',
  });
  return buildPageMetadata({
    locale,
    path: '/officer',
    title: tOverview('metaTitle'),
    description: tOverview('metaDescription'),
  });
}

export default async function OfficerOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  const [session, resolvedSearch, tPortals, tOverview] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], '/officer'),
    searchParams,
    getTranslations('portals'),
    getTranslations('officer.overview'),
  ]);

  const rawMunId = Array.isArray(resolvedSearch.municipalityId)
    ? resolvedSearch.municipalityId[0]
    : resolvedSearch.municipalityId;
  const requestedMunId = rawMunId
    ? (parsePositiveIntParam(rawMunId) ?? undefined)
    : undefined;

  const municipalities =
    session.role === 'ADMIN'
      ? await getMunicipalities().catch(() => [])
      : [];

  const munContext = await resolveOfficerMunicipalityContext({
    session,
    requestedMunicipalityId: requestedMunId,
    municipalities,
  });

  const munQueryParam = munContext.isAdmin
    ? munContext.municipalityId
    : undefined;

  const [dashboardRes, schemesRes] = await Promise.all([
    getOfficerDashboard(munQueryParam),
    getOfficerSchemes({
      municipalityId: munQueryParam,
      page: 1,
      limit: 50,
    }),
  ]);

  const phoneBlocked =
    dashboardRes.kind === 'phone_unverified'
      ? dashboardRes
      : schemesRes.kind === 'phone_unverified'
        ? schemesRes
        : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tPortals('officer.title')}
        </h1>
        <p className="text-sm text-text-muted">
          {tOverview('welcome', { name: session.name })}
        </p>
      </div>

      {phoneBlocked ? (
        <OfficerPhoneBlockedNotice apiMessage={phoneBlocked.message} />
      ) : (
        <>
          <MunicipalityContextBar
            isAdmin={munContext.isAdmin}
            municipalityId={munContext.municipalityId}
            municipalityName={munContext.municipalityName}
            municipalities={munContext.municipalities}
          />

          {dashboardRes.kind !== 'ok' ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-danger"
                aria-hidden="true"
              />
              <span>{dashboardRes.message}</span>
            </div>
          ) : (
            <OfficerOverviewSections
              stats={dashboardRes.data}
              schemes={schemesRes.kind === 'ok' ? schemesRes.data.items : []}
              locale={appLocale}
              municipalityParam={munQueryParam}
            />
          )}
        </>
      )}
    </div>
  );
}
