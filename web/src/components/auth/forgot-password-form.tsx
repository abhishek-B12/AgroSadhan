'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { Button, type ButtonMorphStatus } from '@/components/ui/button';
import {
  FloatingField,
  focusFirstInvalidField,
} from '@/components/ui/floating-field';
import { useCountdown } from '@/hooks/use-countdown';
import { Link } from '@/i18n/navigation';
import { requestOtpCode } from '@/lib/auth-client';
import { savePendingAuthPhone } from '@/lib/auth-storage';
import { createForgotPasswordSchema } from '@/lib/validation/auth';
import { AuthShell, type AuthErrorSummary } from './auth-shell';
import {
  buildApiErrorSummary,
  extractFieldErrorItems,
  useAuthValidationMessages,
} from './use-auth-messages';

interface ForgotPasswordValues {
  phone: string;
}

const FORGOT_FIELDS: ReadonlyArray<keyof ForgotPasswordValues> = ['phone'];

export function ForgotPasswordForm() {
  const tAuth = useTranslations('auth');
  const tFields = useTranslations('auth.fields');
  const tForgot = useTranslations('auth.forgotPassword');
  const tErrors = useTranslations('errors');

  const msgs = useAuthValidationMessages();
  const schema = createForgotPasswordSchema(msgs);

  const {
    register,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    defaultValues: { phone: '' },
  });

  const [submitted, setSubmitted] = useState(false);
  const [errorSummary, setErrorSummary] = useState<AuthErrorSummary | null>(
    null,
  );
  const [errorTrigger, setErrorTrigger] = useState(0);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');
  const lockTimer = useCountdown(0);
  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const triggerError = (summary: AuthErrorSummary) => {
    setErrorSummary(summary);
    setErrorTrigger((prev) => prev + 1);
  };

  const submitValid = async (values: ForgotPasswordValues) => {
    inFlightRef.current = true;
    setErrorSummary(null);
    setMorphStatus('loading');

    try {
      const response = await requestOtpCode({
        phone: values.phone,
        type: 'PASSWORD_RESET',
      });
      setMorphStatus('success');
      savePendingAuthPhone(response.phone || values.phone, 'password_reset');
      setSubmitted(true);
    } catch (err) {
      setMorphStatus('error');
      const parsed = buildApiErrorSummary(
        err,
        setError,
        FORGOT_FIELDS,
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
      title={tForgot('title')}
      subtitle={tForgot('subtitle')}
      autoFocusSummary={false}
      errorSummary={activeErrorSummary}
      errorTrigger={errorTrigger}
      statusBanner={
        submitted
          ? { variant: 'info', message: tForgot('neutralSuccess') }
          : null
      }
      footerLinks={[
        { href: '/login', label: tForgot('backToLogin') },
        { href: '/register', label: tForgot('registerLink') },
      ]}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={handleFormSubmit}
        className="flex flex-col gap-4"
      >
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

        <Button
          type="submit"
          morphStatus={isSubmitting ? 'loading' : morphStatus}
          disabled={isSubmitting || isLocked}
          className="min-h-[48px] w-full"
        >
          {isSubmitting ? tForgot('submitting') : tForgot('submit')}
        </Button>

        {submitted ? (
          <Link
            href="/reset-password"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-primary bg-surface-2 px-4 py-2 text-sm font-semibold text-primary hover:bg-surface"
          >
            <span>{tForgot('goToReset')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
      </form>
    </AuthShell>
  );
}
