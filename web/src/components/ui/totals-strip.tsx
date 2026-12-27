import { Link } from '@/i18n/navigation';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { cn } from '@/lib/cn';

export interface TotalsStripItem {
  label: string;
  value: number;
  href?: string;
  tone?: 'default' | 'warning' | 'danger' | 'success';
  suffix?: string;
}

/**
 * Ruled ledger totals strip: label above, tabular figure below, separated by
 * vertical rules. No icons, no colored squares, no KPI card boxes.
 */
export function TotalsStrip({
  items,
  locale,
  ariaLabel,
  className,
}: {
  items: TotalsStripItem[];
  locale: AppLocale;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        'overflow-x-auto border-y border-border bg-surface',
        className,
      )}
    >
      <dl className="grid min-w-0 grid-cols-2 divide-x divide-y divide-border sm:grid-cols-3 lg:flex lg:divide-y-0">
        {items.map((item) => {
          const valText = `${formatLocaleNumber(item.value, locale)}${item.suffix ?? ''}`;
          const toneClass =
            item.tone === 'warning'
              ? 'text-warning'
              : item.tone === 'danger'
                ? 'text-danger'
                : item.tone === 'success'
                  ? 'text-success'
                  : 'text-text';

          const inner = (
            <div className="flex flex-col gap-0.5 px-4 py-3">
              <dt className="text-xs font-medium text-text-muted">
                {item.label}
              </dt>
              <dd
                className={cn(
                  'font-mono text-xl font-semibold leading-tight tabular-nums',
                  toneClass,
                )}
              >
                {valText}
              </dd>
            </div>
          );

          return (
            <div key={item.label} className="min-w-0 lg:flex-1">
              {item.href ? (
                <Link
                  href={item.href}
                  className="block hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  {inner}
                </Link>
              ) : (
                inner
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}
