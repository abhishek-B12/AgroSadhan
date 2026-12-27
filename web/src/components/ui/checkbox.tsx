'use client';

import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label: string;
  description?: string;
  error?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    { id, label, description, error, className, ...props },
    ref,
  ) {
    const generatedId = useId();
    const checkboxId = id || `checkbox-${generatedId}`;
    const descId = description ? `${checkboxId}-desc` : undefined;
    const errorId = error ? `${checkboxId}-error` : undefined;
    const describedBy =
      [descId, errorId].filter(Boolean).join(' ') || undefined;

    return (
      <div className={cn('flex flex-col gap-1', className)}>
        <label
          htmlFor={checkboxId}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-3 select-none"
        >
          <input
            ref={ref}
            id={checkboxId}
            type="checkbox"
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className="h-5 w-5 shrink-0 cursor-pointer rounded-sm border border-border bg-surface accent-primary"
            {...props}
          />
          <span className="text-base font-medium text-text">{label}</span>
        </label>

        {description ? (
          <p id={descId} className="pl-8 text-sm text-text-muted">
            {description}
          </p>
        ) : null}

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="pl-8 text-sm font-medium text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);
