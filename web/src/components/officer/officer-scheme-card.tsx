'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  daysLeft,
  formatDeadline,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { OfficerScheme, OfficerSchemeStatus } from '@/lib/types/officer';
import {
  Badge,
  Button,
  Card,
  CardContent,
  type BadgeVariant,
} from '@/components/ui';

const STATUS_BADGE: Record<OfficerSchemeStatus, BadgeVariant> = {
  ACTIVE: 'success',
  CLOSED: 'neutral',
  DRAFT: 'warning',
};

export function OfficerSchemeCard({
  scheme,
  municipalityParam,
  locale,
  onSelectStatusAction,
}: {
  scheme: OfficerScheme;
  municipalityParam?: number;
  locale: AppLocale;
  onSelectStatusAction: (nextStatus: OfficerSchemeStatus) => void;
}) {
  const tSchemes = useTranslations('officer.schemes');

  const remainingDays = daysLeft(scheme.deadline);
  const deadlineAhead = remainingDays !== null && remainingDays > 0;
  const quotaPct =
    scheme.totalQuota > 0
      ? Math.min(
          100,
          Math.round((scheme.remainingQuota / scheme.totalQuota) * 100),
        )
      : 0;
  const pendingHref = municipalityParam
    ? `/officer/claims?schemeId=${scheme.id}&status=pending&municipalityId=${municipalityParam}`
    : `/officer/claims?schemeId=${scheme.id}&status=pending`;

  return (
    <article aria-label={scheme.title} className="h-full">
      <Card className="h-full">
      <CardContent className="flex h-full flex-col justify-between gap-4 p-5 text-sm">
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-bold text-text">{scheme.title}</h2>
              <p className="text-xs text-text-muted">
                {scheme.category.name} ·{' '}
                {scheme.wardNumber !== null
                  ? tSchemes('wardScope', {
                      ward: formatLocaleNumber(scheme.wardNumber, locale),
                    })
                  : tSchemes('wholeMunicipality')}
              </p>
            </div>
            <Badge variant={STATUS_BADGE[scheme.status]}>
              {tSchemes(`statuses.${scheme.status}`)}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-2.5 rounded-md border border-border bg-surface-2 p-3">
            <div>
              <p className="text-xs text-text-muted">{tSchemes('rateLabel')}</p>
              <p className="font-bold text-text">
                {formatLocaleNumber(scheme.subsidyPercentage, locale)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted">
                {tSchemes('maxGrantLabel')}
              </p>
              <p className="font-bold text-text">
                {formatMoney(scheme.maxAmount, locale)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">{tSchemes('quotaLabel')}</span>
              <span className="font-semibold text-text">
                {formatLocaleNumber(scheme.remainingQuota, locale)} /{' '}
                {formatLocaleNumber(scheme.totalQuota, locale)}{' '}
                {scheme.unit.symbol}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
            <span>
              {tSchemes('deadlineLabel')}:{' '}
              <strong className="text-text">
                {formatDeadline(scheme.deadline, locale)}
              </strong>{' '}
              (
              {remainingDays !== null && remainingDays >= 0
                ? tSchemes('daysLeftLabel', {
                    days: formatLocaleNumber(remainingDays, locale),
                  })
                : tSchemes('expiredLabel')}
              )
            </span>
            <Link
              href={pendingHref}
              className="font-semibold text-primary hover:underline"
            >
              {tSchemes('pendingClaimsLink', {
                count: formatLocaleNumber(scheme.pendingClaimsCount, locale),
              })}
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {scheme.status === 'ACTIVE' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelectStatusAction('CLOSED')}
            >
              {tSchemes('closeAction')}
            </Button>
          ) : null}

          {scheme.status === 'CLOSED' && deadlineAhead ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onSelectStatusAction('ACTIVE')}
            >
              {tSchemes('reopenAction')}
            </Button>
          ) : null}

          {scheme.status === 'DRAFT' ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onSelectStatusAction('ACTIVE')}
            >
              {tSchemes('publishAction')}
            </Button>
          ) : null}
        </div>
      </CardContent>
      </Card>
    </article>
  );
}
