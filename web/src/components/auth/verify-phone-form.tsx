'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button, type ButtonMorphStatus } from '@/components/ui/button';
import {
  FloatingField,
  focusFirstInvalidField,
} from '@/components/ui/floating-field';
import { useCountdown } from '@/hooks/use-countdown';
import { requestOtpCode, verifyPhoneOtp } from '@/lib/auth-client';
import {
  clearPendingAuthStorage,
  readPendingAuthNotice,
  readPendingAuthPhone,
  subscribePendingAuthStorage,
} from '@/lib/auth-storage';
import { normalizeDigits } from '@/lib/formatters';
import { createVerifyOtpSchema } from '@/lib/validation/auth';
import { PHONE_REGEX } from '@/lib/validation/rules';
import { VerifyResendBar, VerifySuccessPanel } from './auth-field-groups';
import { AuthShell, type AuthErrorSummary } from './auth-shell';
import { DemoInboxHint } from './demo-inbox-hint';
import {
  buildApiErrorSummary,
  extractFieldErrorItems,
  useAuthValidationMessages,
} from './use-auth-messages';

interface VerifyPhoneValues {
  phone: string;
  token: string;
}

const VERIFY_FIELDS: ReadonlyArray<keyof VerifyPhoneValues> = [
  'phone',
  'token',
];

export function VerifyPhoneForm({ demoEnabled }: { demoEnabled: boolean }) {
  const tAuth = useTranslations('auth');
  const tFields = useTranslations('auth.fields');
  const tVerify = useTranslations('auth.verifyPhone');
  const tErrors = useTranslations('errors');

  const msgs = useAuthValidationMessages();
  const schema = createVerifyOtpSchema(msgs);

  const {
    register,
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VerifyPhoneValues>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    defaultValues: { phone: '', token: '' },
  });

  const storedPhone = useSyncExternalStore(
    subscribePendingAuthStorage,
    readPendingAuthPhone,
    () => '',
  );
  const storedNotice = useSyncExternalStore(
    subscribePendingAuthStorage,
    readPendingAuthNotice,
    () => null,
  );

  const [verified, setVerified] = useState(false);
  const [hasVerifyFailure, setHasVerifyFailure] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorSummary, setErrorSummary] = useState<AuthErrorSummary | null>(
    null,
  );
  const [errorTrigger, setErrorTrigger] = useState(0);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');

  const resendTimer = useCountdown(0);
  const rateLimitTimer = useCountdown(0);
  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const rawPhone = useWatch({ control, name: 'phone' }) ?? '';
  const watchedPhone = normalizeDigits(rawPhone.trim());

  useEffect(() => {
    if (storedPhone) {
      setValue('phone', storedPhone);
    }
  }, [storedPhone, setValue]);

  const triggerError = (summary: AuthErrorSummary) => {
    setErrorSummary(summary);
    setErrorTrigger((prev) => prev + 1);
  };

  const submitValid = async (values: VerifyPhoneValues) => {
    inFlightRef.current = true;
    setErrorSummary(null);
    setStatusMessage(null);
    setMorphStatus('loading');

    try {
      await verifyPhoneOtp({ phone: values.phone, token: values.token });
      setMorphStatus('success');
      clearPendingAuthStorage();
      setVerified(true);
      setHasVerifyFailure(false);
    } catch (err) {
      setMorphStatus('error');
      setHasVerifyFailure(true);
      const parsed = buildApiErrorSummary(
        err,
        setError,
        VERIFY_FIELDS,
        tErrors('generic'),
      );
      if (parsed.status === 429) {
        rateLimitTimer.start(parsed.retryAfter ?? 60);
      }
      triggerError(parsed.summary);
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
    } finally {
      inFlightRef.current = false;
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlightRef.current || rateLimitTimer.secondsLeft > 0) {
      return;
    }
    void handleSubmit(submitValid, (formErrors) => {
      setMorphStatus('error');
      setHasVerifyFailure(true);
      triggerError({
        message: tAuth('errorSummaryTitle'),
        items: extractFieldErrorItems(formErrors),
      });
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
    })(event);
  };

  const handleResend = async () => {
    if (
      resending ||
      resendTimer.secondsLeft > 0 ||
      rateLimitTimer.secondsLeft > 0
    ) {
      return;
    }
    if (!PHONE_REGEX.test(watchedPhone)) {
      setError('phone', { type: 'manual', message: msgs.phoneInvalid });
      triggerError({
        message: tAuth('errorSummaryTitle'),
        items: [{ field: 'phone', message: msgs.phoneInvalid }],
      });
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
      return;
    }

    setResending(true);
    setErrorSummary(null);
    setStatusMessage(null);
    try {
      await requestOtpCode({ phone: watchedPhone, type: 'PHONE_VERIFICATION' });
      resendTimer.start(60);
      setStatusMessage(tVerify('resendSuccess'));
    } catch (err) {
      const parsed = buildApiErrorSummary(
        err,
        setError,
        VERIFY_FIELDS,
        tErrors('generic'),
      );
      if (parsed.status === 429) {
        rateLimitTimer.start(parsed.retryAfter ?? 60);
      }
      triggerError(parsed.summary);
    } finally {
      setResending(false);
    }
  };

  const isLocked = rateLimitTimer.secondsLeft > 0;
  const activeErrorSummary: AuthErrorSummary | null = isLocked
    ? { message: tAuth('rateLimited', { seconds: rateLimitTimer.secondsLeft }) }
    : errorSummary;

  const resolvedBannerMessage =
    statusMessage ??
    (storedNotice === 'registered' && !verified
      ? tVerify('registeredNotice')
      : null);

  return (
    <AuthShell
      title={tVerify('title')}
      subtitle={tVerify('subtitle')}
      autoFocusSummary={false}
      errorSummary={activeErrorSummary}
      errorTrigger={errorTrigger}
      statusBanner={
        resolvedBannerMessage
          ? { variant: 'info', message: resolvedBannerMessage }
          : null
      }
      footerLinks={[
        { href: '/login', label: tVerify('backToLogin') },
        { href: '/register', label: tVerify('backToRegister') },
      ]}
    >
      {verified ? (
        <VerifySuccessPanel
          message={tVerify('successMessage')}
          loginLabel={tVerify('proceedToLogin')}
        />
      ) : (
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
            hint={storedPhone ? tVerify('prefilledHint') : undefined}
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

          <Button
            type="submit"
            morphStatus={isSubmitting ? 'loading' : morphStatus}
            disabled={isSubmitting || isLocked}
            className="min-h-[48px] w-full"
          >
            {isSubmitting ? tVerify('submitting') : tVerify('submit')}
          </Button>

          <VerifyResendBar
            resending={resending}
            resendSeconds={resendTimer.secondsLeft}
            isLocked={isLocked}
            hasVerifyFailure={hasVerifyFailure}
            countdownLabel={tVerify('resendCountdown', {
              seconds: resendTimer.secondsLeft,
            })}
            resendingLabel={tVerify('resending')}
            resendLabel={tVerify('resend')}
            sendNewCodeLabel={tVerify('sendNewCodeLink')}
            onResend={() => void handleResend()}
          />
        </form>
      )}
    </AuthShell>
  );
}
