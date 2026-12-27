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
  getPendingVerifications,
  getRejectedVerifications,
  getUserDocuments,
  resolveOfficerMunicipalityContext,
} from '@/lib/officer';
import type { PendingVerificationWithDocs } from '@/lib/types/officer';
import { MunicipalityContextBar } from '@/components/officer/municipality-context-bar';
import { OfficerPhoneBlockedNotice } from '@/components/officer/officer-phone-blocked';
import { VerificationsQueue } from '@/components/officer/verifications-queue';

function readParam(val: string | string[] | undefined): string {
  return (Array.isArray(val) ? val[0] : val) ?? '';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tVerif = await getTranslations({
    locale,
    namespace: 'officer.verifications',
  });
  return buildPageMetadata({
    locale,
    path: '/officer/verifications',
    title: tVerif('metaTitle'),
    description: tVerif('metaDescription'),
  });
}

export default async function OfficerVerificationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  const [session, resolvedSearch, tVerif] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], '/officer/verifications'),
    searchParams,
    getTranslations('officer.verifications'),
  ]);

  const rawMun = readParam(resolvedSearch.municipalityId);
  const requestedMunId = rawMun
    ? (parsePositiveIntParam(rawMun) ?? undefined)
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

  const [pendingRes, rejectedRes] = await Promise.all([
    getPendingVerifications(munQueryParam),
    getRejectedVerifications(munQueryParam),
  ]);
  const enrichAccounts = async (
    res: typeof pendingRes,
  ): Promise<{ items: PendingVerificationWithDocs[]; blockedMsg: string | null }> => {
    if (res.kind !== 'ok') return { items: [], blockedMsg: null };
    const docResults = await Promise.all(
      res.data.map(async (account) => ({
        account,
        docsRes: await getUserDocuments(account.id),
      })),
    );
    const blockedDoc = docResults.find(
      (entry) => entry.docsRes.kind === 'phone_unverified',
    );
    if (blockedDoc && blockedDoc.docsRes.kind === 'phone_unverified') {
      return { items: [], blockedMsg: blockedDoc.docsRes.message };
    }
    return {
      items: docResults.map((entry) => ({
        account: entry.account,
        documents: entry.docsRes.kind === 'ok' ? entry.docsRes.data : [],
      })),
      blockedMsg: null,
    };
  };

  const [pendingEnrichedRes, rejectedEnrichedRes] = await Promise.all([
    enrichAccounts(pendingRes),
    enrichAccounts(rejectedRes),
  ]);
  const enriched = pendingEnrichedRes.items;
  const rejectedEnriched = rejectedEnrichedRes.items;
  const phoneBlockedMsg =
    pendingRes.kind === 'phone_unverified'
      ? pendingRes.message
      : rejectedRes.kind === 'phone_unverified'
        ? rejectedRes.message
        : pendingEnrichedRes.blockedMsg ?? rejectedEnrichedRes.blockedMsg;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tVerif('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tVerif('subtitle')}</p>
      </div>

      {phoneBlockedMsg ? (
        <OfficerPhoneBlockedNotice apiMessage={phoneBlockedMsg} />
      ) : (
        <>
          <MunicipalityContextBar
            isAdmin={munContext.isAdmin}
            municipalityId={munContext.municipalityId}
            municipalityName={munContext.municipalityName}
            municipalities={munContext.municipalities}
          />

          {pendingRes.kind !== 'ok' ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-danger"
                aria-hidden="true"
              />
              <span>{pendingRes.message}</span>
            </div>
          ) : (
            <VerificationsQueue
              initialItems={enriched}
              initialRejectedItems={rejectedEnriched}
              locale={appLocale}
            />
          )}
        </>
      )}
    </div>
  );
}
