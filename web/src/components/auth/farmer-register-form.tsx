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
import { useRouter } from '@/i18n/navigation';
import { registerUser } from '@/lib/auth-client';
import { savePendingAuthPhone } from '@/lib/auth-storage';
import { createRegisterFarmerSchema } from '@/lib/validation/auth';
import { NameEmailFields, PasswordConfirmFields } from './auth-field-groups';
import type { AuthErrorSummary } from './auth-shell';
import { MunicipalityWardFields } from './municipality-ward-fields';
import {
  buildApiErrorSummary,
  extractFieldErrorItems,
  useAuthValidationMessages,
} from './use-auth-messages';

interface FarmerRegisterValues {
  name: string;
  email: string;
  phone: string;
  citizenshipNumber: string;
  municipalityId: number;
  wardId: number;
  password: string;
  confirmPassword: string;
}

const FARMER_FIELDS: ReadonlyArray<keyof FarmerRegisterValues> = [
  'name',
  'email',
  'phone',
  'citizenshipNumber',
  'municipalityId',
  'wardId',
  'password',
  'confirmPassword',
];

export interface RegisterTabFormProps {
  onErrorSummary: (summary: AuthErrorSummary | null) => void;
  onStatusMessage: (message: string | null) => void;
}

export function FarmerRegisterForm({
  onErrorSummary,
  onStatusMessage,
}: RegisterTabFormProps) {
  const router = useRouter();
  const tAuth = useTranslations('auth');
  const tFields = useTranslations('auth.fields');
  const tReg = useTranslations('auth.register');
  const tErrors = useTranslations('errors');
  const msgs = useAuthValidationMessages();
  const schema = createRegisterFarmerSchema(msgs);

  const {
    register,
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FarmerRegisterValues>({
    resolver: zodResolver(schema) as Resolver<FarmerRegisterValues>,
    shouldFocusError: false,
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      citizenshipNumber: '',
      municipalityId: 0,
      wardId: 0,
      password: '',
      confirmPassword: '',
    },
  });

  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');
  const municipalityId = useWatch({ control, name: 'municipalityId' });
  const wardId = useWatch({ control, name: 'wardId' });

  const submitValid = async (values: FarmerRegisterValues) => {
    inFlightRef.current = true;
    onErrorSummary(null);
    onStatusMessage(null);
    setMorphStatus('loading');

    try {
      const response = await registerUser({
        role: 'FARMER',
        name: values.name,
        email: values.email,
        phone: values.phone,
        citizenshipNumber: values.citizenshipNumber,
        wardId: values.wardId,
        password: values.password,
      });

      setMorphStatus('success');
      savePendingAuthPhone(response.phone || values.phone, 'registered');
      onStatusMessage(tReg('neutralSuccess'));
      router.push('/verify-phone');
    } catch (err) {
      setMorphStatus('error');
      const parsed = buildApiErrorSummary(
        err,
        setError,
        FARMER_FIELDS,
        tErrors('generic'),
      );
      onErrorSummary(parsed.summary);
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
    } finally {
      inFlightRef.current = false;
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlightRef.current) return;
    void handleSubmit(submitValid, (formErrors) => {
      setMorphStatus('error');
      onErrorSummary({
        message: tAuth('errorSummaryTitle'),
        items: extractFieldErrorItems(formErrors),
      });
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
    })(event);
  };

  return (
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
        disabled={isSubmitting}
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
          disabled={isSubmitting}
          {...register('phone')}
        />

        <FloatingField
          type="text"
          autoComplete="off"
          maxLength={30}
          label={tFields('citizenshipNumber')}
          hint={tFields('citizenshipHint')}
          required
          error={errors.citizenshipNumber?.message}
          disabled={isSubmitting}
          {...register('citizenshipNumber')}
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
        disabled={isSubmitting}
      />

      <PasswordConfirmFields
        register={register}
        passwordField="password"
        passwordError={errors.password?.message}
        confirmError={errors.confirmPassword?.message}
        disabled={isSubmitting}
      />

      <Button
        type="submit"
        morphStatus={isSubmitting ? 'loading' : morphStatus}
        disabled={isSubmitting}
        className="mt-1 min-h-[48px] w-full"
      >
        {isSubmitting ? tReg('submitting') : tReg('submitFarmer')}
      </Button>
    </form>
  );
}
