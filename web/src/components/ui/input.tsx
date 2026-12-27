'use client';

import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { useFieldContext } from './field';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { id, hasError, className, ...props },
  ref,
) {
  const field = useFieldContext();
  const resolvedId = id ?? field?.inputId;
  const invalid = hasError ?? field?.hasError ?? false;
  const describedBy = props['aria-describedby'] ?? field?.describedBy;

  return (
    <input
      ref={ref}
      id={resolvedId}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={cn(
        'min-h-[44px] w-full rounded-md border bg-surface px-3 py-2 text-base text-text placeholder:text-text-muted transition-colors disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-70',
        invalid
          ? 'border-danger bg-danger-soft/20'
          : 'border-border hover:border-text-muted',
        className,
      )}
      {...props}
    />
  );
});
