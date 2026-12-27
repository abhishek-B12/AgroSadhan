'use client';

import { ChevronDown } from 'lucide-react';
import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { useFieldContext } from './field';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ id, hasError, className, children, ...props }, ref) {
    const field = useFieldContext();
    const resolvedId = id ?? field?.inputId;
    const invalid = hasError ?? field?.hasError ?? false;
    const describedBy = props['aria-describedby'] ?? field?.describedBy;

    return (
      <div className="relative">
        <select
          ref={ref}
          id={resolvedId}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            'min-h-[44px] w-full appearance-none rounded-md border bg-surface py-2 pl-3 pr-10 text-base text-text transition-colors disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-70',
            invalid
              ? 'border-danger bg-danger-soft/20'
              : 'border-border hover:border-text-muted',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted"
        />
      </div>
    );
  },
);
