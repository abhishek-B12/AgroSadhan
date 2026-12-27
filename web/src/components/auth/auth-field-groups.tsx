'use client';

import { CheckCircle2, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  forwardRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
} from 'react';
import type { FieldValues, Path, UseFormRegister } from 'react-hook-form';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { passwordStrength } from '@/lib/validation/rules';
import { Button } from '@/components/ui/button';
import { FloatingField } from '@/components/ui/floating-field';

export interface FloatingPasswordProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'placeholder'> {
  label: string;
  hint?: string;
  error?: string;
  showStrengthHint?: boolean;
}

export const FloatingPasswordField = forwardRef<
  HTMLInputElement,
  FloatingPasswordProps
>(function FloatingPasswordField(
  {
    label,
    hint,
    error,
    showStrengthHint = false,
    value,
    onChange,
    ...props
  },
  ref,
) {
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');
  const [visible, setVisible] = useState(false);
  const [internalVal, setInternalVal] = useState('');

  const currentVal = typeof value === 'string' ? value : internalVal;
  const strength = passwordStrength(currentVal);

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

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (value === undefined) setInternalVal(e.target.value);
    onChange?.(e);
  };

  return (
    <FloatingField
      ref={ref}
      type={visible ? 'text' : 'password'}
      label={label}
      hint={hint}
      error={error}
      value={value}
      onChange={handleChange}
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? tCommon('hidePassword') : tCommon('showPassword')}
          aria-pressed={visible}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-text-muted hover:text-text cursor-pointer"
        >
          {visible ? (
            <EyeOff className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Eye className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      }
      footerSlot={
        showStrengthHint && currentVal.length > 0 ? (
          <p className="text-sm text-text-muted">
            <span className={cn('font-semibold', strengthColor)}>
              {strengthLabel}
            </span>
            {missingLabels.length > 0 ? `: ${missingLabels.join(', ')}` : null}
          </p>
        ) : undefined
      }
      {...props}
    />
  );
});

export function NameEmailFields<
  T extends FieldValues & { name: string; email: string },
>({
  register,
  nameError,
  emailError,
  disabled = false,
}: {
  register: UseFormRegister<T>;
  nameError?: string;
  emailError?: string;
  disabled?: boolean;
}) {
  const tFields = useTranslations('auth.fields');

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FloatingField
        type="text"
        autoComplete="name"
        maxLength={100}
        label={tFields('name')}
        required
        error={nameError}
        disabled={disabled}
        {...register('name' as Path<T>)}
      />

      <FloatingField
        type="email"
        autoComplete="email"
        maxLength={100}
        label={tFields('email')}
        required
        error={emailError}
        disabled={disabled}
        {...register('email' as Path<T>)}
      />
    </div>
  );
}

export function PasswordConfirmFields<T extends FieldValues>({
  register,
  passwordField,
  confirmField = 'confirmPassword' as Path<T>,
  passwordLabel,
  passwordError,
  confirmError,
  disabled = false,
}: {
  register: UseFormRegister<T>;
  passwordField: Path<T>;
  confirmField?: Path<T>;
  passwordLabel?: string;
  passwordError?: string;
  confirmError?: string;
  disabled?: boolean;
}) {
  const tFields = useTranslations('auth.fields');

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FloatingPasswordField
        label={passwordLabel ?? tFields('password')}
        required
        error={passwordError}
        autoComplete="new-password"
        maxLength={72}
        showStrengthHint
        disabled={disabled}
        {...register(passwordField)}
      />

      <FloatingPasswordField
        label={tFields('confirmPassword')}
        required
        error={confirmError}
        autoComplete="new-password"
        maxLength={72}
        disabled={disabled}
        {...register(confirmField)}
      />
    </div>
  );
}

export function VerifySuccessPanel({
  message,
  loginLabel,
}: {
  message: string;
  loginLabel: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-start gap-4 rounded-md border border-success/35 bg-success-soft p-4"
    >
      <div className="flex items-start gap-2.5">
        <CheckCircle2
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-success"
        />
        <p className="font-medium text-text">{message}</p>
      </div>
      <Link
        href="/login"
        className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
      >
        {loginLabel}
      </Link>
    </div>
  );
}

export function VerifyResendBar({
  resending,
  resendSeconds,
  isLocked,
  hasVerifyFailure,
  countdownLabel,
  resendingLabel,
  resendLabel,
  sendNewCodeLabel,
  onResend,
}: {
  resending: boolean;
  resendSeconds: number;
  isLocked: boolean;
  hasVerifyFailure: boolean;
  countdownLabel: string;
  resendingLabel: string;
  resendLabel: string;
  sendNewCodeLabel: string;
  onResend: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
      <Button
        type="button"
        variant="outline"
        size="sm"
        loading={resending}
        disabled={resending || resendSeconds > 0 || isLocked}
        onClick={onResend}
        leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
      >
        {resendSeconds > 0
          ? countdownLabel
          : resending
            ? resendingLabel
            : resendLabel}
      </Button>
      {hasVerifyFailure ? (
        <a
          href="#resend-code"
          onClick={(event) => {
            event.preventDefault();
            onResend();
          }}
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
        >
          {sendNewCodeLabel}
        </a>
      ) : null}
    </div>
  );
}
