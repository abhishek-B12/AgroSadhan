import { formatBsAdParts } from '@/lib/bs-date';
import type { AppLocale } from '@/lib/formatters';
import { cn } from '@/lib/cn';

export interface BsDateDisplayProps {
  value: string | Date;
  locale: AppLocale;
  inline?: boolean;
  className?: string;
}

export function BsDateDisplay({
  value,
  locale,
  inline = false,
  className,
}: BsDateDisplayProps) {
  const { bs, ad } = formatBsAdParts(value, locale);

  if (!bs) {
    return (
      <span className={cn('tabular-nums text-text', className)}>{ad}</span>
    );
  }

  return (
    <span
      className={cn(
        inline ? 'inline-flex items-baseline gap-1.5' : 'inline-flex flex-col leading-tight',
        'tabular-nums',
        className,
      )}
    >
      <span className="font-medium text-text">{bs}</span>
      <span className="text-[11px] font-normal text-text-muted">{ad}</span>
    </span>
  );
}
