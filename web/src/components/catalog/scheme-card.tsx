import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { Link } from '@/i18n/navigation';
import type { CatalogScheme } from '@/lib/catalog';
import {
  daysLeft,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';

export interface SchemeCardLabels {
  wholeMunicipality: string;
  wardLabel: (ward: number) => string;
  subsidyRate: string;
  maxGrant: string;
  quotaProgress: string;
  quotaRemaining: (remaining: number, total: number, symbol: string) => string;
  deadlineLabel: string;
  daysLeftText: (days: number) => string;
  closingToday: string;
  expiredTag: string;
  closingSoon: string;
  closedStatus: string;
  draftStatus: string;
  perFarmerLimit: string;
  perFarmerUnits: (limit: number, symbol: string) => string;
  viewDetails: string;
}

export interface SchemeCardProps {
  scheme: CatalogScheme;
  locale: AppLocale;
  labels: SchemeCardLabels;
  nowMs?: number;
  variant?: 'default' | 'ledger';
}

export function SchemeCard({
  scheme,
  locale,
  labels,
  nowMs,
  variant = 'default',
}: SchemeCardProps) {
  const remainingDays = daysLeft(
    scheme.deadline,
    nowMs !== undefined ? new Date(nowMs) : undefined,
  );
  const isExpired = remainingDays !== null && remainingDays < 0;
  const closingSoon =
    remainingDays !== null && remainingDays >= 0 && remainingDays < 7;
  const quotaPct =
    scheme.totalQuota > 0
      ? Math.max(
          0,
          Math.min(100, (scheme.remainingQuota / scheme.totalQuota) * 100),
        )
      : 0;

  const wardText = scheme.ward
    ? labels.wardLabel(scheme.ward.wardNumber)
    : labels.wholeMunicipality;

  return (
    <Link
      href={`/subsidies/${scheme.id}`}
      className={
        variant === 'ledger'
          ? 'group block border-b border-border bg-surface px-4 py-4 transition-transform duration-150 hover:translate-x-[2px] hover:bg-surface-2/50'
          : 'group flex h-full flex-col rounded-[6px] border border-border bg-surface p-4 hover:border-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-text-muted">
        <span>
          {scheme.municipality.name} · {wardText}
        </span>
        <span className="font-mono font-semibold tabular-nums text-primary">
          {formatLocaleNumber(scheme.subsidyPercentage, locale)}%
          {scheme.status === 'CLOSED'
            ? ` · ${labels.closedStatus}`
            : scheme.status === 'DRAFT'
              ? ` · ${labels.draftStatus}`
              : isExpired
                ? ` · ${labels.expiredTag}`
                : closingSoon
                  ? ` · ${labels.closingSoon}`
                  : ''}
        </span>
      </div>

      <h3 className="mt-1.5 text-base font-semibold leading-snug text-text underline-offset-4 group-hover:text-primary group-hover:underline">
        {scheme.title}
      </h3>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-3 text-xs">
        <div>
          <dt className="text-text-muted">{labels.maxGrant}</dt>
          <dd className="font-mono font-semibold tabular-nums text-text">
            {formatMoney(scheme.maxAmount, locale)}
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-text-muted">{labels.deadlineLabel}</dt>
          <dd>
            <BsDateDisplay
              value={scheme.deadline}
              locale={locale}
              className="text-right text-xs"
            />
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">{labels.quotaProgress}</dt>
          <dd className="font-mono font-semibold tabular-nums text-text">
            {labels.quotaRemaining(
              scheme.remainingQuota,
              scheme.totalQuota,
              scheme.unit.symbol,
            )}
          </dd>
          <div
            aria-hidden="true"
            className="mt-1 h-1 w-full overflow-hidden rounded-[2px] bg-surface-2"
          >
            <div
              className="h-full bg-primary"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
        <div className="text-right">
          <dt className="text-text-muted">{labels.perFarmerLimit}</dt>
          <dd className="font-mono font-semibold tabular-nums text-text">
            {scheme.perFarmerLimit !== null
              ? labels.perFarmerUnits(scheme.perFarmerLimit, scheme.unit.symbol)
              : '—'}
          </dd>
        </div>
      </dl>
    </Link>
  );
}
