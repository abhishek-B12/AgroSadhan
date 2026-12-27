'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  daysLeft,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { OfficerScheme, OfficerSchemeStatus } from '@/lib/types/officer';
import { Button, ConsoleLedgerTable, LedgerStatusLabel } from '@/components/ui';
import { BsDateDisplay } from '@/components/ui/bs-date-display';

function schemeStatusTone(status: OfficerSchemeStatus) {
  if (status === 'ACTIVE') return 'success' as const;
  if (status === 'DRAFT') return 'warning' as const;
  return 'neutral' as const;
}

export interface OfficerSchemesLedgerTableProps {
  items: OfficerScheme[];
  municipalityParam?: number;
  locale: AppLocale;
  onStatusAction: (scheme: OfficerScheme, nextStatus: OfficerSchemeStatus) => void;
}

export function OfficerSchemesLedgerTable({
  items,
  municipalityParam,
  locale,
  onStatusAction,
}: OfficerSchemesLedgerTableProps) {
  const tSchemes = useTranslations('officer.schemes');

  return (
    <ConsoleLedgerTable
      caption={tSchemes('filterLabel')}
      className="hidden md:block"
    >
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">{tSchemes('filterLabel')}</th>
          <th scope="col" className="text-right">{tSchemes('rateLabel')}</th>
          <th scope="col" className="text-right">{tSchemes('maxGrantLabel')}</th>
          <th scope="col" className="text-right">{tSchemes('quotaLabel')}</th>
          <th scope="col">{tSchemes('deadlineLabel')}</th>
          <th scope="col">Status</th>
          <th scope="col" className="text-right">Action</th>
        </tr>
      </thead>
      <tbody>
        {items.map((scheme) => {
          const remainingDays = daysLeft(scheme.deadline);
          const deadlineAhead = remainingDays !== null && remainingDays > 0;
          const pendingHref = municipalityParam
            ? `/officer/claims?schemeId=${scheme.id}&status=pending&municipalityId=${municipalityParam}`
            : `/officer/claims?schemeId=${scheme.id}&status=pending`;

          return (
            <tr key={scheme.id} className="hover:bg-surface-2/60">
              <td className="font-mono text-xs tabular-nums text-text-muted">
                #{scheme.id}
              </td>
              <td className="max-w-[240px]">
                <p className="truncate font-semibold text-text">
                  {scheme.title}
                </p>
                <p className="truncate text-xs text-text-muted">
                  {scheme.category.name} ·{' '}
                  {scheme.wardNumber !== null
                    ? tSchemes('wardScope', {
                        ward: formatLocaleNumber(scheme.wardNumber, locale),
                      })
                    : tSchemes('wholeMunicipality')}
                </p>
              </td>
              <td className="text-right font-semibold tabular-nums whitespace-nowrap text-text">
                {formatLocaleNumber(scheme.subsidyPercentage, locale)}%
              </td>
              <td className="text-right font-semibold tabular-nums whitespace-nowrap text-text">
                {formatMoney(scheme.maxAmount, locale)}
              </td>
              <td className="text-right tabular-nums whitespace-nowrap text-text">
                {formatLocaleNumber(scheme.remainingQuota, locale)} /{' '}
                {formatLocaleNumber(scheme.totalQuota, locale)}{' '}
                <span className="text-xs text-text-muted">
                  {scheme.unit.symbol}
                </span>
              </td>
              <td className="whitespace-nowrap">
                <BsDateDisplay value={scheme.deadline} locale={locale} />
              </td>
              <td className="whitespace-nowrap">
                <LedgerStatusLabel
                  label={tSchemes(`statuses.${scheme.status}`)}
                  tone={schemeStatusTone(scheme.status)}
                />
              </td>
              <td className="text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-1.5">
                  <Link
                    href={pendingHref}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    {formatLocaleNumber(scheme.pendingClaimsCount, locale)}
                  </Link>
                  <Link
                    href={
                      municipalityParam
                        ? `/officer/schemes/${scheme.id}/edit?municipalityId=${municipalityParam}`
                        : `/officer/schemes/${scheme.id}/edit`
                    }
                    className="inline-flex min-h-[32px] items-center rounded-sm border border-border bg-surface-2 px-2.5 text-xs font-semibold text-text hover:border-primary hover:text-primary"
                  >
                    {tSchemes('editButton')}
                  </Link>
                  {scheme.status === 'ACTIVE' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onStatusAction(scheme, 'CLOSED')}
                    >
                      {tSchemes('closeAction')}
                    </Button>
                  ) : scheme.status === 'CLOSED' && deadlineAhead ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onStatusAction(scheme, 'ACTIVE')}
                    >
                      {tSchemes('reopenAction')}
                    </Button>
                  ) : scheme.status === 'DRAFT' ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => onStatusAction(scheme, 'ACTIVE')}
                    >
                      {tSchemes('publishAction')}
                    </Button>
                  ) : null}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </ConsoleLedgerTable>
  );
}
