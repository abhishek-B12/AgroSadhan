import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Square-cornered plain text status label for ruled ledger rows.
 */
export function LedgerStatusLabel({
  label,
  tone = 'neutral',
  className,
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  className?: string;
}) {
  const toneClass =
    tone === 'success'
      ? 'border-success/50 text-success'
      : tone === 'warning'
        ? 'border-warning/50 text-warning'
        : tone === 'danger'
          ? 'border-danger/50 text-danger'
          : tone === 'info'
            ? 'border-info/50 text-info'
            : 'border-border text-text-muted';

  return (
    <span
      className={cn(
        'inline-block whitespace-nowrap rounded-[2px] border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
        toneClass,
        className,
      )}
    >
      {label}
    </span>
  );
}

/**
 * Ruled ledger table container with sticky header and 40px rows.
 */
export function ConsoleLedgerTable({
  caption,
  children,
  className,
}: {
  caption?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'overflow-x-auto border-y border-border bg-surface',
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-sm [&_tbody_tr]:h-10 [&_tbody_tr]:border-b [&_tbody_tr]:border-border [&_tbody_tr:last-child]:border-b-0 [&_td]:px-3 [&_td]:py-2 [&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:border-b [&_th]:border-border [&_th]:bg-surface-2 [&_th]:px-3 [&_th]:py-2 [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-text-muted [&_thead_tr]:h-9">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}
