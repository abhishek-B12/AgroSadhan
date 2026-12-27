import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const SIZE_CLASSES = {
  sm: 'h-4 w-4 border-2',
  md: 'h-5 w-5 border-2',
  lg: 'h-8 w-8 border-[3px]',
};

export function Spinner({
  size = 'md',
  label,
  className,
  ...props
}: SpinnerProps) {
  const hasLabel = typeof label === 'string' && label.length > 0;

  return (
    <span
      role={hasLabel ? 'status' : undefined}
      aria-label={hasLabel ? label : undefined}
      aria-hidden={!hasLabel || undefined}
      className={cn('inline-flex items-center justify-center', className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          'animate-spin rounded-full border-current border-t-transparent',
          SIZE_CLASSES[size],
        )}
      />
      {hasLabel ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
