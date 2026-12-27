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
  getOfficerSchemes,
  resolveOfficerMunicipalityContext,
} from '@/lib/officer';
import type { OfficerSchemeStatus } from '@/lib/types/officer';
import { MunicipalityContextBar } from '@/components/officer/municipality-context-bar';
import { OfficerPhoneBlockedNotice } from '@/components/officer/officer-phone-blocked';
import { OfficerSchemesList } from '@/components/officer/officer-schemes-list';

const VALID_SCHEME_STATUSES = new Set<OfficerSchemeStatus>([
  'ACTIVE',
  'CLOSED',
  'DRAFT',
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
  const tSchemes = await getTranslations({
    locale,
    namespace: 'officer.schemes',
  });
  return buildPageMetadata({
    locale,
    path: '/officer/schemes',
    title: tSchemes('metaTitle'),
    description: tSchemes('metaDescription'),
  });
}

export default async function OfficerSchemesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  const [session, resolvedSearch, tSchemes] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], '/officer/schemes'),
    searchParams,
    getTranslations('officer.schemes'),
  ]);

  const rawMun = readParam(resolvedSearch.municipalityId);
  const requestedMunId = rawMun
    ? (parsePositiveIntParam(rawMun) ?? undefined)
    : undefined;

  const rawStatus = readParam(resolvedSearch.status).toUpperCase();
  const statusFilter: OfficerSchemeStatus | 'ALL' = VALID_SCHEME_STATUSES.has(
    rawStatus as OfficerSchemeStatus,
  )
    ? (rawStatus as OfficerSchemeStatus)
    : 'ALL';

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

  const schemesRes = await getOfficerSchemes({
    municipalityId: munQueryParam,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    page,
    limit: 12,
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tSchemes('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tSchemes('subtitle')}</p>
      </div>

      {schemesRes.kind === 'phone_unverified' ? (
        <OfficerPhoneBlockedNotice apiMessage={schemesRes.message} />
      ) : (
        <>
          <MunicipalityContextBar
            isAdmin={munContext.isAdmin}
            municipalityId={munContext.municipalityId}
            municipalityName={munContext.municipalityName}
            municipalities={munContext.municipalities}
          />

          {schemesRes.kind !== 'ok' ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-danger"
                aria-hidden="true"
              />
              <span>{schemesRes.message}</span>
            </div>
          ) : (
            <OfficerSchemesList
              initialItems={schemesRes.data.items}
              pagination={schemesRes.data.pagination}
              statusFilter={statusFilter}
              municipalityParam={munQueryParam}
              locale={appLocale}
            />
          )}
        </>
      )}
    </div>
  );
}
