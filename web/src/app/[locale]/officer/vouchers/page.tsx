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
  getVoucherByCode,
  resolveOfficerMunicipalityContext,
} from '@/lib/officer';
import { PrintVoucherButton } from '@/components/farmer/print-voucher-button';
import { VoucherSheet } from '@/components/farmer/voucher-sheet';
import { CollectVoucherButton } from '@/components/officer/collect-voucher-button';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { ConsoleLedgerTable, LedgerStatusLabel } from '@/components/ui/ledger-list';
import { formatLocaleNumber } from '@/lib/formatters';
import { MunicipalityContextBar } from '@/components/officer/municipality-context-bar';
import { OfficerPhoneBlockedNotice } from '@/components/officer/officer-phone-blocked';
import { VoucherLookupForm } from '@/components/officer/voucher-lookup-form';

function readParam(val: string | string[] | undefined): string {
  return (Array.isArray(val) ? val[0] : val) ?? '';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tVouchers = await getTranslations({
    locale,
    namespace: 'officer.vouchers',
  });
  return buildPageMetadata({
    locale,
    path: '/officer/vouchers',
    title: tVouchers('metaTitle'),
    description: tVouchers('metaDescription'),
  });
}

export default async function OfficerVouchersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  const [session, resolvedSearch, tVouchers] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], '/officer/vouchers'),
    searchParams,
    getTranslations('officer.vouchers'),
  ]);

  const rawCode = readParam(resolvedSearch.code).trim();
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

  const lookupRes = rawCode ? await getVoucherByCode(rawCode) : null;
  const phoneCheckRes = !lookupRes
    ? await getOfficerDashboard(munQueryParam)
    : null;

  const phoneBlocked =
    lookupRes?.kind === 'phone_unverified'
      ? lookupRes.message
      : phoneCheckRes?.kind === 'phone_unverified'
        ? phoneCheckRes.message
        : null;

  let lookupErrorText: string | null = null;
  if (lookupRes) {
    if (lookupRes.kind === 'invalid_format') {
      lookupErrorText = tVouchers('formatError');
    } else if (lookupRes.kind === 'not_found') {
      lookupErrorText = tVouchers('notFoundError');
    } else if (lookupRes.kind === 'not_approved') {
      lookupErrorText = tVouchers('notApprovedError');
    } else if (lookupRes.kind === 'forbidden') {
      lookupErrorText = tVouchers('forbiddenMunicipalityError');
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tVouchers('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tVouchers('subtitle')}</p>
      </div>

      {phoneBlocked ? (
        <OfficerPhoneBlockedNotice apiMessage={phoneBlocked} />
      ) : (
        <>
          <div className="print:hidden">
            <MunicipalityContextBar
              isAdmin={munContext.isAdmin}
              municipalityId={munContext.municipalityId}
              municipalityName={munContext.municipalityName}
              municipalities={munContext.municipalities}
              resetParams={[]}
            />
          </div>

          <div className="print:hidden">
            <VoucherLookupForm
              initialCode={rawCode}
              municipalityParam={munQueryParam}
            />
          </div>

          {lookupErrorText ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text print:hidden"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                aria-hidden="true"
              />
              <span>{lookupErrorText}</span>
            </div>
          ) : null}

          {lookupRes?.kind === 'ok' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                <CollectVoucherButton
                  applicationId={lookupRes.voucher.applicationId}
                  initialCollected={lookupRes.voucher.collected}
                  initialCollectedAt={lookupRes.voucher.collectedAt}
                  initialCollectedByName={lookupRes.voucher.collectedByName}
                  locale={appLocale}
                />
                <PrintVoucherButton />
              </div>
              <ConsoleLedgerTable
                caption={tVouchers('title')}
                className="hidden md:block print:hidden"
              >
                <thead>
                  <tr>
                    <th scope="col">{tVouchers('codeLabel')}</th>
                    <th scope="col">Farmer</th>
                    <th scope="col">Citizenship</th>
                    <th scope="col" className="text-right">Units</th>
                    <th scope="col">Status</th>
                    <th scope="col">Date</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="font-mono text-xs font-semibold tabular-nums text-primary">
                      {lookupRes.voucher.voucherCode}
                    </td>
                    <td className="font-semibold text-text">
                      {lookupRes.voucher.farmerName}
                    </td>
                    <td className="font-mono text-xs tabular-nums text-text-muted">
                      {lookupRes.voucher.citizenshipNumber || '—'}
                    </td>
                    <td className="text-right font-semibold tabular-nums text-text">
                      {formatLocaleNumber(lookupRes.voucher.requestedUnits, appLocale)}{' '}
                      {lookupRes.voucher.unitSymbol}
                    </td>
                    <td className="whitespace-nowrap">
                      <LedgerStatusLabel label="APPROVED" tone="success" />
                    </td>
                    <td className="whitespace-nowrap">
                      {lookupRes.voucher.approvedAt ? (
                        <BsDateDisplay
                          value={lookupRes.voucher.approvedAt}
                          locale={appLocale}
                        />
                      ) : (
                        <span className="text-text-muted">—</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </ConsoleLedgerTable>
              <VoucherSheet voucher={lookupRes.voucher} locale={appLocale} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
