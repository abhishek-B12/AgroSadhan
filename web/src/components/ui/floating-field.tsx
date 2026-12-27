'use client';

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface FloatingFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string;
  hint?: string;
  error?: string;
  endAdornment?: ReactNode;
  footerSlot?: ReactNode;
}

export function focusFirstInvalidField(form: HTMLFormElement | null): void {
  if (!form) return;
  const firstInvalid = form.querySelector<HTMLElement>(
    "[aria-invalid='true'], input:invalid, select:invalid, textarea:invalid",
  );
  firstInvalid?.focus();
}

export const FloatingField = forwardRef<HTMLInputElement, FloatingFieldProps>(
  function FloatingField(
    {
      id,
      label,
      hint,
      error,
      required,
      endAdornment,
      footerSlot,
      className,
      ...props
    },
    ref,
  ) {
    const { isReduced } = useMotionPreference();
    const generatedId = useId();
    const inputId = id ?? `ag-ff-${generatedId}`;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy =
      [hintId, errorId].filter(Boolean).join(' ') || undefined;

    return (
      <div className={cn('flex flex-col gap-1', className)}>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-required={required || undefined}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            placeholder=" "
            className={cn(
              'peer min-h-[54px] w-full rounded-md border bg-surface px-3.5 pb-2 pt-5 text-base text-text focus:outline-none',
              endAdornment ? 'pr-12' : '',
              error
                ? 'border-danger bg-danger-soft/20'
                : 'border-border focus:border-primary',
            )}
            {...props}
          />
          <label
            htmlFor={inputId}
            className={cn(
              'pointer-events-none absolute left-3.5 origin-top-left font-medium',
              error
                ? 'text-danger'
                : 'text-text-muted peer-focus:text-primary',
              isReduced
                ? 'top-1.5 text-xs transition-opacity duration-[var(--motion-duration-press)]'
                : 'top-3.5 scale-100 translate-y-0 transition-[transform,opacity,color] duration-[var(--motion-duration-small)] ease-[var(--motion-ease-out)] peer-focus:top-2 peer-focus:-translate-y-0.5 peer-focus:scale-75 peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:-translate-y-0.5 peer-[:not(:placeholder-shown)]:scale-75',
            )}
          >
            {label}
          </label>
          {endAdornment ? (
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
              {endAdornment}
            </div>
          ) : null}
        </div>

        {hint ? (
          <p id={hintId} className="text-xs text-text-muted">
            {hint}
          </p>
        ) : null}

        {footerSlot}

        {error ? (
          <p id={errorId} role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);
