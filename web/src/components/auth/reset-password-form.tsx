'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button, type ButtonMorphStatus } from '@/components/ui/button';
import {
  FloatingField,
  focusFirstInvalidField,
} from '@/components/ui/floating-field';
import { useToast } from '@/components/ui/toast';
import { useCountdown } from '@/hooks/use-countdown';
import { Link, useRouter } from '@/i18n/navigation';
import { resetPasswordWithOtp } from '@/lib/auth-client';
import {
  clearPendingAuthStorage,
  readPendingAuthPhone,
} from '@/lib/auth-storage';
import { normalizeDigits } from '@/lib/formatters';
import { createResetPasswordSchema } from '@/lib/validation/auth';
import { PasswordConfirmFields } from './auth-field-groups';
import { AuthShell, type AuthErrorSummary } from './auth-shell';
import { DemoInboxHint } from './demo-inbox-hint';
import {
  buildApiErrorSummary,
  extractFieldErrorItems,
  useAuthValidationMessages,
} from './use-auth-messages';

interface ResetPasswordValues {
  phone: string;
  token: string;
  newPassword: string;
  confirmPassword: string;
}

const RESET_FIELDS: ReadonlyArray<keyof ResetPasswordValues> = [
  'phone',
  'token',
  'newPassword',
  'confirmPassword',
];

export function ResetPasswordForm({ demoEnabled }: { demoEnabled: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const tAuth = useTranslations('auth');
  const tFields = useTranslations('auth.fields');
  const tLogin = useTranslations('auth.login');
  const tReset = useTranslations('auth.resetPassword');
  const tErrors = useTranslations('errors');

  const msgs = useAuthValidationMessages();
  const schema = createResetPasswordSchema(msgs);

  const {
    register,
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    defaultValues: {
      phone: '',
      token: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const [hasFailure, setHasFailure] = useState(false);
  const [errorSummary, setErrorSummary] = useState<AuthErrorSummary | null>(
    null,
  );
  const [errorTrigger, setErrorTrigger] = useState(0);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');
  const lockTimer = useCountdown(0);
  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const rawPhone = useWatch({ control, name: 'phone' }) ?? '';
  const watchedPhone = normalizeDigits(rawPhone.trim());

  useEffect(() => {
    const stored = readPendingAuthPhone();
    if (stored) {
      setValue('phone', stored);
    }
  }, [setValue]);

  const triggerError = (summary: AuthErrorSummary) => {
    setErrorSummary(summary);
    setErrorTrigger((prev) => prev + 1);
  };

  const submitValid = async (values: ResetPasswordValues) => {
    inFlightRef.current = true;
    setErrorSummary(null);
    setMorphStatus('loading');

    try {
      await resetPasswordWithOtp({
        phone: values.phone,
        token: values.token,
        newPassword: values.newPassword,
      });
      setMorphStatus('success');
      clearPendingAuthStorage();
      toast({
        title: tLogin('resetSuccessToast'),
        variant: 'success',
      });
      router.push('/login?reset=1');
    } catch (err) {
      setMorphStatus('error');
      setHasFailure(true);
      const parsed = buildApiErrorSummary(
        err,
        setError,
        RESET_FIELDS,
        tErrors('generic'),
      );
      if (parsed.status === 429) {
        lockTimer.start(parsed.retryAfter ?? 60);
      }
      triggerError(parsed.summary);
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
    } finally {
      inFlightRef.current = false;
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlightRef.current || lockTimer.secondsLeft > 0) {
      return;
    }
    void handleSubmit(submitValid, (formErrors) => {
      setMorphStatus('error');
      setHasFailure(true);
      triggerError({
        message: tAuth('errorSummaryTitle'),
        items: extractFieldErrorItems(formErrors),
      });
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
    })(event);
  };

  const isLocked = lockTimer.secondsLeft > 0;
  const activeErrorSummary: AuthErrorSummary | null = isLocked
    ? { message: tAuth('rateLimited', { seconds: lockTimer.secondsLeft }) }
    : errorSummary;

  return (
    <AuthShell
      title={tReset('title')}
      subtitle={tReset('subtitle')}
      autoFocusSummary={false}
      errorSummary={activeErrorSummary}
      errorTrigger={errorTrigger}
      footerLinks={[
        { href: '/forgot-password', label: tReset('sendNewCodeLink') },
        { href: '/login', label: tReset('backToLogin') },
      ]}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={handleFormSubmit}
        className="flex flex-col gap-4"
      >
        <DemoInboxHint demoEnabled={demoEnabled} phone={watchedPhone} />

        <FloatingField
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          label={tFields('phone')}
          required
          error={errors.phone?.message}
          disabled={isSubmitting || isLocked}
          {...register('phone')}
        />

        <FloatingField
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={10}
          label={tFields('otpCode')}
          required
          error={errors.token?.message}
          disabled={isSubmitting || isLocked}
          {...register('token')}
        />

        <PasswordConfirmFields
          register={register}
          passwordField="newPassword"
          passwordLabel={tFields('newPassword')}
          passwordError={errors.newPassword?.message}
          confirmError={errors.confirmPassword?.message}
          disabled={isSubmitting || isLocked}
        />

        <Button
          type="submit"
          morphStatus={isSubmitting ? 'loading' : morphStatus}
          disabled={isSubmitting || isLocked}
          className="mt-1 min-h-[48px] w-full"
        >
          {isSubmitting ? tReset('submitting') : tReset('submit')}
        </Button>

        {hasFailure ? (
          <Link
            href="/forgot-password"
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tReset('sendNewCodeLink')}
          </Link>
        ) : null}
      </form>
    </AuthShell>
  );
}
