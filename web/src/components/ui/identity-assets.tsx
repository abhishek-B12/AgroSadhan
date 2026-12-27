import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function TerraceContourPattern({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 180"
      fill="none"
      preserveAspectRatio="none"
      className={cn('pointer-events-none select-none text-primary/15', className)}
    >
      <path
        d="M-20 155 C 95 110, 210 135, 320 98 C 430 62, 520 88, 620 48"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M-20 128 C 100 84, 218 106, 330 70 C 440 34, 530 60, 620 20"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <path
        d="M-20 96 C 110 56, 226 76, 340 42 C 445 10, 540 34, 620 -4"
        stroke="currentColor"
        strokeWidth="0.9"
      />
      <path
        d="M-20 176 C 110 140, 230 160, 345 126 C 460 92, 545 118, 620 84"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="6 6"
      />
    </svg>
  );
}

export function PaperGrainSurface({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'ag-paper-grain rounded-lg border border-border bg-surface text-text shadow-sm',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function VoucherTicket({
  header,
  stub,
  className,
}: {
  header: ReactNode;
  stub: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('ag-ticket overflow-hidden', className)}>
      <div className="p-5">{header}</div>
      <div className="ag-ticket-perforation px-5 py-4 bg-surface-2/60">
        {stub}
      </div>
    </div>
  );
}

export function LedgerTable({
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
        'min-w-0 w-full max-w-full overflow-x-auto rounded-lg border border-border bg-surface shadow-sm',
        className,
      )}
    >
      <table className="ag-ledger-table">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}
