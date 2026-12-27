'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { Button, type ButtonMorphStatus } from '@/components/ui/button';
import { FloatingField } from '@/components/ui/floating-field';
import { useCountdown } from '@/hooks/use-countdown';
import { loginWithSession } from '@/lib/auth-client';
import { safeNextPath } from '@/lib/safe-next';
import { createLoginSchema } from '@/lib/validation/auth';
import { FloatingPasswordField } from './auth-field-groups';
import { AuthShell, type AuthErrorSummary } from './auth-shell';
import {
  buildApiErrorSummary,
  extractFieldErrorItems,
  useAuthValidationMessages,
} from './use-auth-messages';

export interface LoginFormProps {
  rawNext?: string;
  resetSuccess?: boolean;
}

interface LoginFormValues {
  identifier: string;
  password: string;
}

const LOGIN_FIELDS: ReadonlyArray<keyof LoginFormValues> = [
  'identifier',
  'password',
];

export function LoginForm({ rawNext, resetSuccess = false }: LoginFormProps) {
  const locale = useLocale();
  const router = useRouter();
  const tAuth = useTranslations('auth');
  const tFields = useTranslations('auth.fields');
  const tLogin = useTranslations('auth.login');
  const tErrors = useTranslations('errors');

  const msgs = useAuthValidationMessages();
  const schema = createLoginSchema(msgs);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    defaultValues: { identifier: '', password: '' },
  });

  const [errorSummary, setErrorSummary] = useState<AuthErrorSummary | null>(
    null,
  );
  const [errorTrigger, setErrorTrigger] = useState(0);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');
  const lockTimer = useCountdown(0);
  const inFlightRef = useRef(false);

  const triggerError = (summary: AuthErrorSummary) => {
    setErrorSummary(summary);
    setErrorTrigger((prev) => prev + 1);
  };

  const submitValid = async (values: LoginFormValues) => {
    inFlightRef.current = true;
    setErrorSummary(null);
    setMorphStatus('loading');

    try {
      const user = await loginWithSession({
        identifier: values.identifier,
        password: values.password,
      });
      setMorphStatus('success');
      const destination = safeNextPath(rawNext, locale, user.role);
      router.push(destination);
      router.refresh();
    } catch (err) {
      setMorphStatus('error');
      const parsed = buildApiErrorSummary(
        err,
        setError,
        LOGIN_FIELDS,
        tErrors('generic'),
      );
      if (parsed.status === 429) {
        const retrySeconds = parsed.retryAfter ?? 60;
        lockTimer.start(retrySeconds);
        triggerError({
          message: tAuth('rateLimited', { seconds: retrySeconds }),
        });
      } else if (parsed.status === 401) {
        triggerError({ message: tLogin('invalidCredentials') });
      } else {
        triggerError(parsed.summary);
      }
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
    })(event);
  };

  const isLocked = lockTimer.secondsLeft > 0;
  const activeErrorSummary: AuthErrorSummary | null = isLocked
    ? { message: tAuth('rateLimited', { seconds: lockTimer.secondsLeft }) }
    : errorSummary;

  return (
    <AuthShell
      title={tLogin('title')}
      subtitle={tLogin('subtitle')}
      errorSummary={activeErrorSummary}
      errorTrigger={errorTrigger}
      statusBanner={
        resetSuccess
          ? { variant: 'success', message: tLogin('resetSuccessBanner') }
          : null
      }
      footerLinks={[
        { href: '/forgot-password', label: tLogin('forgotLink') },
        { href: '/register', label: tLogin('registerLink') },
        { href: '/register/officer', label: tLogin('officerLink') },
      ]}
    >
      <form
        noValidate
        onSubmit={handleFormSubmit}
        className="flex flex-col gap-4"
      >
        <FloatingField
          type="text"
          autoComplete="username"
          maxLength={100}
          label={tFields('identifier')}
          hint={tFields('identifierHint')}
          required
          error={errors.identifier?.message}
          disabled={isSubmitting || isLocked}
          {...register('identifier')}
        />

        <FloatingPasswordField
          label={tFields('password')}
          required
          error={errors.password?.message}
          autoComplete="current-password"
          maxLength={72}
          disabled={isSubmitting || isLocked}
          {...register('password')}
        />

        <Button
          type="submit"
          morphStatus={isSubmitting ? 'loading' : morphStatus}
          disabled={isSubmitting || isLocked}
          className="mt-1 min-h-[48px] w-full"
        >
          {isSubmitting ? tLogin('submitting') : tLogin('submit')}
        </Button>
      </form>
    </AuthShell>
  );
}
