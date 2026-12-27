import { getTranslations } from 'next-intl/server';
import {
  getCategories,
  getMunicipalities,
  getUnits,
  getWards,
} from '@/lib/catalog';
import {
  parsePositiveIntParam,
  type RawSearchParams,
} from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import {
  getOfficerDashboard,
  resolveOfficerMunicipalityContext,
} from '@/lib/officer';
import { CreateSchemeForm } from '@/components/officer/create-scheme-form';
import { OfficerPhoneBlockedNotice } from '@/components/officer/officer-phone-blocked';

function readParam(val: string | string[] | undefined): string {
  return (Array.isArray(val) ? val[0] : val) ?? '';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tNew = await getTranslations({
    locale,
    namespace: 'officer.schemeCreate',
  });
  return buildPageMetadata({
    locale,
    path: '/officer/schemes/new',
    title: tNew('metaTitle'),
    description: tNew('metaDescription'),
  });
}

export default async function OfficerCreateSchemePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  const [session, resolvedSearch, tNew] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], '/officer/schemes/new'),
    searchParams,
    getTranslations('officer.schemeCreate'),
  ]);

  const rawMun = readParam(resolvedSearch.municipalityId);
  const requestedMunId = rawMun
    ? (parsePositiveIntParam(rawMun) ?? undefined)
    : undefined;

  const [municipalities, categories, units] = await Promise.all([
    session.role === 'ADMIN'
      ? getMunicipalities().catch(() => [])
      : Promise.resolve([]),
    getCategories().catch(() => []),
    getUnits().catch(() => []),
  ]);

  const munContext = await resolveOfficerMunicipalityContext({
    session,
    requestedMunicipalityId: requestedMunId,
    municipalities,
  });

  const phoneCheckRes = await getOfficerDashboard(
    munContext.isAdmin ? munContext.municipalityId : undefined,
  );
  if (phoneCheckRes.kind === 'phone_unverified') {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <OfficerPhoneBlockedNotice apiMessage={phoneCheckRes.message} />
      </div>
    );
  }

  const initialWards = munContext.municipalityId
    ? ((await getWards(munContext.municipalityId).catch(() => [])) ?? [])
    : [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tNew('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tNew('subtitle')}</p>
      </div>

      <CreateSchemeForm
        isAdmin={munContext.isAdmin}
        municipalityId={munContext.municipalityId}
        municipalityName={munContext.municipalityName}
        municipalities={munContext.municipalities}
        initialWards={initialWards}
        categories={categories}
        units={units}
        locale={appLocale}
      />
    </div>
  );
}
