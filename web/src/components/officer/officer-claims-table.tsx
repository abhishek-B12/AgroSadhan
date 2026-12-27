'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { OfficerClaimSummary } from '@/lib/types/officer';
import { Card, CardContent, ConsoleLedgerTable, LedgerStatusLabel } from '@/components/ui';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import {
  claimStatusKey,
  claimStatusVariant,
} from '@/components/farmer/status-badges';

function statusTone(status: OfficerClaimSummary['status']) {
  const v = claimStatusVariant(status);
  if (v === 'success' || v === 'warning' || v === 'danger' || v === 'info') {
    return v;
  }
  return 'neutral' as const;
}

export function buildClaimReviewHref(
  claim: OfficerClaimSummary,
  municipalityParam?: number,
) {
  const params = new URLSearchParams({
    schemeId: String(claim.schemeId),
  });
  if (municipalityParam) {
    params.set('municipalityId', String(municipalityParam));
  }
  return `/officer/claims/${claim.id}?${params.toString()}`;
}

export function OfficerClaimsTable({
  items,
  municipalityParam,
  locale,
  focusedIndex = -1,
}: {
  items: OfficerClaimSummary[];
  municipalityParam?: number;
  locale: AppLocale;
  focusedIndex?: number;
}) {
  const tClaims = useTranslations('officer.claims');
  const tStatus = useTranslations('farmer');

  return (
    <>
      <div className="space-y-3 md:hidden">
        {items.map((claim, idx) => (
          <Card
            key={claim.id}
            data-claim-id={claim.id}
            data-row-focused={focusedIndex === idx ? 'true' : undefined}
            className={cn(
              focusedIndex === idx ? 'ring-2 ring-primary' : '',
            )}
          >
            <CardContent className="space-y-2.5 p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-xs tabular-nums text-text-muted">
                    #{claim.id}
                  </p>
                  <p className="font-bold text-text">{claim.farmerName}</p>
                  <p className="font-mono text-xs text-text-muted">
                    {claim.farmerPhone}
                  </p>
                </div>
                <LedgerStatusLabel
                  label={tStatus(claimStatusKey(claim.status))}
                  tone={statusTone(claim.status)}
                />
              </div>
              <p className="font-medium text-text">{claim.schemeTitle}</p>
              <div className="grid grid-cols-2 gap-2 text-xs text-text-muted">
                <span>
                  {tClaims('colCitizenship')}:{' '}
                  <strong className="font-mono tabular-nums text-text">
                    {claim.citizenshipNumber || '—'}
                  </strong>
                </span>
                <span className="text-right">
                  {tClaims('colUnits')}:{' '}
                  <strong className="tabular-nums text-text">
                    {formatLocaleNumber(claim.requestedUnits, locale)}
                  </strong>
                </span>
                <span className="col-span-2 flex items-center gap-1.5">
                  {tClaims('colAppliedDate')}:{' '}
                  <BsDateDisplay value={claim.appliedDate} locale={locale} inline />
                </span>
              </div>
              <Link
                href={buildClaimReviewHref(claim, municipalityParam)}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
              >
                {tClaims('reviewButton')}
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConsoleLedgerTable
        caption={tClaims('tabsLabel')}
        className="hidden md:block"
      >
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">{tClaims('colFarmer')}</th>
            <th scope="col">{tClaims('colPhone')}</th>
            <th scope="col">{tClaims('colCitizenship')}</th>
            <th scope="col">{tClaims('colScheme')}</th>
            <th scope="col" className="text-right">
              {tClaims('colUnits')}
            </th>
            <th scope="col">{tClaims('colStatus')}</th>
            <th scope="col">{tClaims('colAppliedDate')}</th>
            <th scope="col" className="text-right">
              {tClaims('colAction')}
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((claim, idx) => (
            <tr
              key={claim.id}
              data-claim-id={claim.id}
              data-row-focused={focusedIndex === idx ? 'true' : undefined}
              className={cn(
                'hover:bg-surface-2/60',
                focusedIndex === idx ? 'bg-accent-soft outline outline-2 -outline-offset-2 outline-primary' : '',
              )}
            >
              <td className="font-mono text-xs tabular-nums text-text-muted">
                #{claim.id}
              </td>
              <td className="font-semibold text-text">{claim.farmerName}</td>
              <td className="font-mono text-xs tabular-nums text-text-muted">
                {claim.farmerPhone}
              </td>
              <td className="font-mono text-xs tabular-nums text-text-muted">
                {claim.citizenshipNumber || '—'}
              </td>
              <td className="max-w-[220px] truncate text-text">
                {claim.schemeTitle}
              </td>
              <td className="text-right font-semibold tabular-nums text-text">
                {formatLocaleNumber(claim.requestedUnits, locale)}
              </td>
              <td className="whitespace-nowrap">
                <LedgerStatusLabel
                  label={tStatus(claimStatusKey(claim.status))}
                  tone={statusTone(claim.status)}
                />
              </td>
              <td className="whitespace-nowrap">
                <BsDateDisplay value={claim.appliedDate} locale={locale} />
              </td>
              <td className="text-right whitespace-nowrap">
                <Link
                  href={buildClaimReviewHref(claim, municipalityParam)}
                  className="inline-flex min-h-[32px] items-center rounded-sm bg-primary px-3 text-xs font-semibold text-primary-contrast hover:bg-primary-hover"
                >
                  {tClaims('reviewButton')}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </ConsoleLedgerTable>
    </>
  );
}
