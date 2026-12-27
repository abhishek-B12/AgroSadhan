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
  getOfficerClaims,
  getOfficerSchemes,
  resolveOfficerMunicipalityContext,
} from '@/lib/officer';
import type { OfficerClaimsStatusFilter } from '@/lib/types/officer';
import { MunicipalityContextBar } from '@/components/officer/municipality-context-bar';
import { OfficerClaimsQueue } from '@/components/officer/officer-claims-queue';
import { OfficerPhoneBlockedNotice } from '@/components/officer/officer-phone-blocked';

const VALID_STATUSES = new Set<OfficerClaimsStatusFilter>([
  'all',
  'pending',
  'approved',
  'rejected',
]);

function readParam(val: string | string[] | undefined): string {
  return (Array.isArray(val) ? val[0] : val) ?? '';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tClaims = await getTranslations({ locale, namespace: 'officer.claims' });
  return buildPageMetadata({
    locale,
    path: '/officer/claims',
    title: tClaims('metaTitle'),
    description: tClaims('metaDescription'),
  });
}

export default async function OfficerClaimsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  const [session, resolvedSearch, tClaims] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], '/officer/claims'),
    searchParams,
    getTranslations('officer.claims'),
  ]);

  const rawMun = readParam(resolvedSearch.municipalityId);
  const requestedMunId = rawMun
    ? (parsePositiveIntParam(rawMun) ?? undefined)
    : undefined;

  const rawStatus = readParam(resolvedSearch.status).toLowerCase();
  const statusFilter: OfficerClaimsStatusFilter = VALID_STATUSES.has(
    rawStatus as OfficerClaimsStatusFilter,
  )
    ? (rawStatus as OfficerClaimsStatusFilter)
    : 'all';

  const rawScheme = readParam(resolvedSearch.schemeId);
  const schemeId = rawScheme
    ? (parsePositiveIntParam(rawScheme) ?? undefined)
    : undefined;

  const searchText = readParam(resolvedSearch.search).trim();
  const rawPage = readParam(resolvedSearch.page);
  const page = rawPage ? (parsePositiveIntParam(rawPage) ?? 1) : 1;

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

  const [claimsRes, schemesRes] = await Promise.all([
    getOfficerClaims({
      municipalityId: munQueryParam,
      status: statusFilter,
      schemeId,
      search: searchText || undefined,
      page,
      limit: 12,
    }),
    getOfficerSchemes({
      municipalityId: munQueryParam,
      page: 1,
      limit: 50,
    }),
  ]);

  const phoneBlocked =
    claimsRes.kind === 'phone_unverified'
      ? claimsRes
      : schemesRes.kind === 'phone_unverified'
        ? schemesRes
        : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tClaims('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tClaims('subtitle')}</p>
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

          {claimsRes.kind !== 'ok' ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-danger"
                aria-hidden="true"
              />
              <span>{claimsRes.message}</span>
            </div>
          ) : (
            <OfficerClaimsQueue
              items={claimsRes.data.items}
              pagination={claimsRes.data.pagination}
              schemes={schemesRes.kind === 'ok' ? schemesRes.data.items : []}
              status={statusFilter}
              schemeId={schemeId}
              search={searchText}
              municipalityParam={munQueryParam}
              locale={appLocale}
            />
          )}
        </>
      )}
    </div>
  );
}
