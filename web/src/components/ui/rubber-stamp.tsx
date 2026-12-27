import { formatBsShort } from '@/lib/bs-date';
import type { AppLocale } from '@/lib/formatters';
import { cn } from '@/lib/cn';

export type StampStatus = 'APPROVED' | 'REJECTED' | 'PENDING';

export interface RubberStampProps {
  status: StampStatus;
  date?: string | Date | null;
  label: string;
  locale: AppLocale;
  className?: string;
}

const STAMP_COLOR: Record<StampStatus, string> = {
  APPROVED: 'text-success border-success',
  REJECTED: 'text-danger border-danger',
  PENDING: 'text-warning border-warning',
};

/**
 * Static SVG rubber stamp with subtle ink-texture filter (<1 KB), fixed -2deg
 * rotation, and accessible DOM text. No animation.
 */
export function RubberStamp({
  status,
  date,
  label,
  locale,
  className,
}: RubberStampProps) {
  const bsDate = date ? formatBsShort(date, locale) : null;
  const filterId = `ag-ink-${status.toLowerCase()}`;

  return (
    <span
      data-testid={`stamp-${status.toLowerCase()}`}
      className={cn(
        'relative inline-flex select-none flex-col items-center justify-center rounded-[4px] border-[1.5px] px-2.5 py-1 text-center leading-none print:border-black print:text-black',
        STAMP_COLOR[status],
        className,
      )}
      style={{ transform: 'rotate(-2deg)' }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 120 44"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25 print:hidden"
        preserveAspectRatio="none"
      >
        <defs>
          <filter id={filterId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves="2"
              result="n"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="n"
              scale="1.5"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
        <rect
          x="2"
          y="2"
          width="116"
          height="40"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="6 3 2 2"
          filter={`url(#${filterId})`}
        />
      </svg>
      <span className="relative text-[11px] font-bold uppercase tracking-wider">
        {label}
      </span>
      {bsDate ? (
        <span className="relative mt-0.5 font-mono text-[10px] tabular-nums opacity-90">
          {bsDate}
        </span>
      ) : null}
    </span>
  );
}
