'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { passwordStrength } from '@/lib/validation/rules';
import { useFieldContext } from './field';

export interface PasswordInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  hasError?: boolean;
  showStrengthHint?: boolean;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    {
      id,
      hasError,
      showStrengthHint = false,
      value,
      onChange,
      className,
      ...props
    },
    ref,
  ) {
    const tCommon = useTranslations('common');
    const tVal = useTranslations('validation');
    const field = useFieldContext();

    const [visible, setVisible] = useState(false);
    const [internalValue, setInternalValue] = useState('');

    const currentValue = typeof value === 'string' ? value : internalValue;
    const resolvedId = id ?? field?.inputId;
    const invalid = hasError ?? field?.hasError ?? false;
    const describedBy = props['aria-describedby'] ?? field?.describedBy;
    const strength = passwordStrength(currentValue);

    const strengthLabel =
      strength.level === 'strong'
        ? tVal('strengthStrong')
        : strength.level === 'fair'
          ? tVal('strengthFair')
          : tVal('strengthWeak');

    const strengthColor =
      strength.level === 'strong'
        ? 'text-success'
        : strength.level === 'fair'
          ? 'text-warning'
          : 'text-danger';

    const missingLabels = strength.missing.map((req) =>
      req === 'length'
        ? tVal('reqLength')
        : req === 'letter'
          ? tVal('reqLetter')
          : tVal('reqDigit'),
    );

    return (
      <div className="flex flex-col gap-1.5">
        <div className="relative flex items-center">
          <input
            ref={ref}
            id={resolvedId}
            type={visible ? 'text' : 'password'}
            value={value}
            onChange={(event) => {
              if (value === undefined) {
                setInternalValue(event.target.value);
              }
              onChange?.(event);
            }}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={cn(
              'min-h-[44px] w-full rounded-md border bg-surface py-2 pl-3 pr-12 text-base text-text placeholder:text-text-muted transition-colors disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-70',
              invalid
                ? 'border-danger bg-danger-soft/20'
                : 'border-border hover:border-text-muted',
              className,
            )}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={
              visible ? tCommon('hidePassword') : tCommon('showPassword')
            }
            aria-pressed={visible}
            className="absolute right-0.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-text-muted hover:text-text cursor-pointer"
          >
            {visible ? (
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Eye className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {showStrengthHint && currentValue.length > 0 ? (
          <p className="text-sm text-text-muted">
            <span className={cn('font-semibold', strengthColor)}>
              {strengthLabel}
            </span>
            {missingLabels.length > 0 ? `: ${missingLabels.join(', ')}` : null}
          </p>
        ) : null}
      </div>
    );
  },
);
