import { CheckCircle2, Sprout } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import {
  formatDate,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { ClaimVoucher } from '@/lib/types/farmer';
import { CopyButton } from '@/components/ui/copy-button';
import { VoucherTicket } from '@/components/ui/identity-assets';
import { RubberStamp } from '@/components/ui/rubber-stamp';

export async function VoucherSheet({
  voucher: v,
  locale,
}: {
  voucher: ClaimVoucher;
  locale: AppLocale;
}) {
  const [tVoucher, tCommon] = await Promise.all([
    getTranslations('farmer.voucher'),
    getTranslations('common'),
  ]);

  const hasAmounts =
    v.standardPrice !== null &&
    v.grantPerUnit !== null &&
    v.farmerPayPerUnit !== null &&
    v.totalGrant !== null &&
    v.totalFarmerPay !== null;

  const mainTicket = (
    <>
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start print:border-black/40">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-contrast print:border print:border-black print:bg-white print:text-black">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-xl font-bold text-text print:text-black">
              {tCommon('brandName')}
            </h1>
            <p className="text-sm font-semibold text-text-muted print:text-black">
              {tVoucher('documentTitle')}
            </p>
          </div>
        </div>

        <div className="space-y-1.5 text-left sm:text-right">
          <p className="text-xs uppercase tracking-wide text-text-muted print:text-black">
            {tVoucher('voucherCodeLabel')}
          </p>
          <p className="font-mono text-lg font-extrabold text-primary tabular-nums print:text-black">
            {v.voucherCode}
          </p>
          <RubberStamp
            status="APPROVED"
            date={v.approvedAt}
            label={tVoucher('approvedBadge')}
            locale={locale}
            className="print:border-black print:text-black"
          />
          {v.collected ? (
            <div className="pt-1">
              <RubberStamp
                status="APPROVED"
                date={v.collectedAt ?? v.approvedAt}
                label={tVoucher('collectedStamp')}
                locale={locale}
                className="print:border-black print:text-black"
              />
            </div>
          ) : null}
        </div>
      </header>

      <section className="mt-5 grid grid-cols-1 gap-6 border-b border-border pb-5 sm:grid-cols-2 print:grid-cols-2 print:border-black/40">
        <div className="space-y-2 text-sm">
          <h2 className="font-bold text-text print:text-black">
            {tVoucher('farmerDetailsHeading')}
          </h2>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('farmerNameLabel')}:{' '}
            </span>
            <strong>{v.farmerName}</strong>
          </p>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('phoneLabel')}:{' '}
            </span>
            <strong>{v.farmerPhone}</strong>
          </p>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('citizenshipLabel')}:{' '}
            </span>
            <strong className="font-mono tabular-nums">{v.citizenshipNumber || '—'}</strong>
          </p>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('locationLabel')}:{' '}
            </span>
            <strong>
              {v.municipalityName || '—'}
              {v.wardNumber !== null
                ? `, ${tVoucher('wardValue', {
                    ward: formatLocaleNumber(v.wardNumber, locale),
                  })}`
                : ''}
            </strong>
          </p>
        </div>

        <div className="space-y-2 text-sm">
          <h2 className="font-bold text-text print:text-black">
            {tVoucher('schemeDetailsHeading')}
          </h2>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('schemeLabel')}:{' '}
            </span>
            <strong>{v.schemeTitle}</strong>
          </p>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('categoryLabel')}:{' '}
            </span>
            <strong>{v.categoryName}</strong>
          </p>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('fiscalYearLabel')}:{' '}
            </span>
            <strong>{v.fiscalYear}</strong>
          </p>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('unitsLabel')}:{' '}
            </span>
            <strong>
              {formatLocaleNumber(v.requestedUnits, locale)} {v.unitSymbol}
            </strong>
          </p>
          <p>
            <span className="text-text-muted print:text-black">
              {tVoucher('rateLabel')}:{' '}
            </span>
            <strong>{formatLocaleNumber(v.subsidyPercentage, locale)}%</strong>
          </p>
        </div>
      </section>

      <section className="mt-5 border-b border-border pb-5 print:border-black/40">
        <h2 className="mb-3 text-sm font-bold text-text print:text-black">
          {tVoucher('amountsHeading')}
        </h2>

        {hasAmounts ? (
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 print:grid-cols-2">
            {[
              {
                label: tVoucher('benchmarkPriceLabel'),
                amount: formatMoney(v.standardPrice!, locale),
                highlight: false,
                wide: false,
              },
              {
                label: tVoucher('grantPerUnitLabel'),
                amount: formatMoney(v.grantPerUnit!, locale),
                highlight: false,
                wide: false,
              },
              {
                label: tVoucher('farmerPayPerUnitLabel'),
                amount: formatMoney(v.farmerPayPerUnit!, locale),
                highlight: false,
                wide: false,
              },
              {
                label: tVoucher('totalGrantLabel'),
                amount: formatMoney(v.totalGrant!, locale),
                highlight: true,
                wide: false,
              },
              {
                label: tVoucher('totalFarmerPayLabel'),
                amount: formatMoney(v.totalFarmerPay!, locale),
                highlight: false,
                wide: true,
              },
            ].map((row) => (
              <div
                key={row.label}
                className={`rounded-md border border-border bg-surface-2 p-3 print:border-black/40 print:bg-white ${row.wide ? 'sm:col-span-2 print:col-span-2' : ''}`}
              >
                <p className="text-xs text-text-muted print:text-black">
                  {row.label}
                </p>
                <p
                  className={
                    row.highlight
                      ? 'text-base font-extrabold text-primary print:text-black'
                      : 'font-bold'
                  }
                >
                  {row.amount}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md border border-border bg-surface-2 px-4 py-3 text-sm font-medium print:border-black/40 print:bg-white">
            {tVoucher('amountConfirmedAtCollection')}
          </p>
        )}
      </section>

      <section className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 print:grid-cols-2">
        <div>
          <p className="text-xs text-text-muted print:text-black">
            {tVoucher('approvedAtLabel')}
          </p>
          <p className="font-semibold">
            {v.approvedAt ? formatDate(v.approvedAt, locale) : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-text-muted print:text-black">
            {tVoucher('approvingOfficerLabel')}
          </p>
          <p className="font-semibold">
            {v.approvingOfficerName || '—'}
            {v.approvingOfficerPost ? ` (${v.approvingOfficerPost})` : ''}
          </p>
        </div>
      </section>
    </>
  );

  const ticketStub = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-text-muted print:text-black">
            {tVoucher('collectionStubHeading')}
          </p>
          <p className="text-sm font-bold text-text print:text-black">
            {v.schemeTitle}
          </p>
        </div>
        <div className="print:hidden">
          <CopyButton
            value={v.voucherCode}
            label={tVoucher('copyCodeButton')}
            className="[&_button]:min-h-[48px]"
          />
        </div>
      </div>

      <footer className="rounded-md border border-border bg-surface p-4 text-sm print:border-black/40 print:bg-white">
        <p className="flex items-start gap-2 font-medium">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-primary print:text-black"
            aria-hidden="true"
          />
          <span>{tVoucher('collectionSteps')}</span>
        </p>
      </footer>
    </div>
  );

  return (
    <article className="text-text print:text-black">
      <VoucherTicket
        className="print:rounded-none print:border print:border-black print:bg-white print:text-black print:shadow-none sm:[&>div:first-child]:p-8"
        header={mainTicket}
        stub={ticketStub}
      />
    </article>
  );
}
