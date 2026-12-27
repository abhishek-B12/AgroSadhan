'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { Button, type ButtonMorphStatus } from '@/components/ui/button';
import {
  FloatingField,
  focusFirstInvalidField,
} from '@/components/ui/floating-field';
import { useCountdown } from '@/hooks/use-countdown';
import { useRouter } from '@/i18n/navigation';
import { registerOfficerWithInvite } from '@/lib/auth-client';
import { savePendingAuthPhone } from '@/lib/auth-storage';
import { createOfficerRegisterSchema } from '@/lib/validation/auth';
import { NameEmailFields, PasswordConfirmFields } from './auth-field-groups';
import { AuthShell, type AuthErrorSummary } from './auth-shell';
import { MunicipalityWardFields } from './municipality-ward-fields';
import {
  buildApiErrorSummary,
  extractFieldErrorItems,
  useAuthValidationMessages,
} from './use-auth-messages';

interface OfficerRegisterValues {
  name: string;
  email: string;
  phone: string;
  officerPost: string;
  municipalityId: number;
  wardId: number;
  inviteCode: string;
  password: string;
  confirmPassword: string;
}

const OFFICER_FIELDS: ReadonlyArray<keyof OfficerRegisterValues> = [
  'name',
  'email',
  'phone',
  'officerPost',
  'municipalityId',
  'wardId',
  'inviteCode',
  'password',
  'confirmPassword',
];

export function OfficerRegisterForm() {
  const router = useRouter();
  const tAuth = useTranslations('auth');
  const tFields = useTranslations('auth.fields');
  const tOfficer = useTranslations('auth.officer');
  const tErrors = useTranslations('errors');

  const msgs = useAuthValidationMessages();
  const schema = createOfficerRegisterSchema(msgs);

  const {
    register,
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OfficerRegisterValues>({
    resolver: zodResolver(schema) as Resolver<OfficerRegisterValues>,
    shouldFocusError: false,
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      officerPost: '',
      municipalityId: 0,
      wardId: 0,
      inviteCode: '',
      password: '',
      confirmPassword: '',
    },
  });

  const [errorSummary, setErrorSummary] = useState<AuthErrorSummary | null>(
    null,
  );
  const [errorTrigger, setErrorTrigger] = useState(0);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');
  const lockTimer = useCountdown(0);
  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const municipalityId = useWatch({ control, name: 'municipalityId' });
  const wardId = useWatch({ control, name: 'wardId' });

  const triggerError = (summary: AuthErrorSummary) => {
    setErrorSummary(summary);
    setErrorTrigger((prev) => prev + 1);
  };

  const submitValid = async (values: OfficerRegisterValues) => {
    inFlightRef.current = true;
    setErrorSummary(null);
    setMorphStatus('loading');

    try {
      const response = await registerOfficerWithInvite({
        name: values.name,
        email: values.email,
        phone: values.phone,
        officerPost: values.officerPost,
        wardId: values.wardId,
        inviteCode: values.inviteCode,
        password: values.password,
      });

      setMorphStatus('success');
      savePendingAuthPhone(response.phone || values.phone, 'registered');
      router.push('/verify-phone');
    } catch (err) {
      setMorphStatus('error');
      const parsed = buildApiErrorSummary(
        err,
        setError,
        OFFICER_FIELDS,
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
      title={tOfficer('title')}
      subtitle={tOfficer('subtitle')}
      maxWidth="lg"
      autoFocusSummary={false}
      errorSummary={activeErrorSummary}
      errorTrigger={errorTrigger}
      statusBanner={{ variant: 'info', message: tOfficer('inviteNote') }}
      footerLinks={[
        { href: '/login', label: tOfficer('backToLogin') },
        { href: '/register', label: tOfficer('standardRegisterLink') },
      ]}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={handleFormSubmit}
        className="flex flex-col gap-4"
      >
        <NameEmailFields
          register={register}
          nameError={errors.name?.message}
          emailError={errors.email?.message}
          disabled={isSubmitting || isLocked}
        />

        <div className="grid gap-4 sm:grid-cols-2">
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
            autoComplete="organization-title"
            maxLength={100}
            label={tFields('officerPost')}
            required
            error={errors.officerPost?.message}
            disabled={isSubmitting || isLocked}
            {...register('officerPost')}
          />
        </div>

        <MunicipalityWardFields
          municipalityId={municipalityId}
          wardId={wardId}
          onMunicipalityChange={(id) =>
            setValue('municipalityId', id, {
              shouldValidate: id > 0 || Boolean(errors.municipalityId),
            })
          }
          onWardChange={(id) =>
            setValue('wardId', id, {
              shouldValidate: id > 0 || Boolean(errors.wardId),
            })
          }
          municipalityError={errors.municipalityId?.message}
          wardError={errors.wardId?.message}
          disabled={isSubmitting || isLocked}
        />

        <FloatingField
          type="text"
          autoComplete="off"
          maxLength={64}
          label={tFields('inviteCode')}
          required
          error={errors.inviteCode?.message}
          disabled={isSubmitting || isLocked}
          {...register('inviteCode')}
        />

        <PasswordConfirmFields
          register={register}
          passwordField="password"
          passwordError={errors.password?.message}
          confirmError={errors.confirmPassword?.message}
          disabled={isSubmitting || isLocked}
        />

        <Button
          type="submit"
          morphStatus={isSubmitting ? 'loading' : morphStatus}
          disabled={isSubmitting || isLocked}
          className="mt-1 min-h-[48px] w-full"
        >
          {isSubmitting ? tOfficer('submitting') : tOfficer('submit')}
        </Button>
      </form>
    </AuthShell>
  );
}
