'use client';

import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { useFieldContext } from './field';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ id, hasError, className, ...props }, ref) {
    const field = useFieldContext();
    const resolvedId = id ?? field?.inputId;
    const invalid = hasError ?? field?.hasError ?? false;
    const describedBy = props['aria-describedby'] ?? field?.describedBy;

    return (
      <textarea
        ref={ref}
        id={resolvedId}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-[108px] w-full rounded-md border bg-surface px-3 py-2.5 text-base text-text placeholder:text-text-muted transition-colors disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-70',
          invalid
            ? 'border-danger bg-danger-soft/20'
            : 'border-border hover:border-text-muted',
          className,
        )}
        {...props}
      />
    );
  },
);
