'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { Button, type ButtonMorphStatus } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import {
  FloatingField,
  focusFirstInvalidField,
} from '@/components/ui/floating-field';
import { Textarea } from '@/components/ui/textarea';
import { useRouter } from '@/i18n/navigation';
import { registerUser } from '@/lib/auth-client';
import { savePendingAuthPhone } from '@/lib/auth-storage';
import { createRegisterVendorSchema } from '@/lib/validation/auth';
import { NameEmailFields, PasswordConfirmFields } from './auth-field-groups';
import type { RegisterTabFormProps } from './farmer-register-form';
import { MunicipalityWardFields } from './municipality-ward-fields';
import {
  buildApiErrorSummary,
  extractFieldErrorItems,
  useAuthValidationMessages,
} from './use-auth-messages';

interface VendorRegisterValues {
  name: string;
  email: string;
  phone: string;
  panNumber: string;
  businessName: string;
  shopAddress: string;
  municipalityId: number;
  wardId: number;
  vendorDescription?: string;
  password: string;
  confirmPassword: string;
}

const VENDOR_FIELDS: ReadonlyArray<keyof VendorRegisterValues> = [
  'name',
  'email',
  'phone',
  'panNumber',
  'businessName',
  'shopAddress',
  'municipalityId',
  'wardId',
  'vendorDescription',
  'password',
  'confirmPassword',
];

export function VendorRegisterForm({
  onErrorSummary,
  onStatusMessage,
}: RegisterTabFormProps) {
  const router = useRouter();
  const tAuth = useTranslations('auth');
  const tFields = useTranslations('auth.fields');
  const tReg = useTranslations('auth.register');
  const tErrors = useTranslations('errors');
  const msgs = useAuthValidationMessages();
  const schema = createRegisterVendorSchema(msgs);

  const {
    register,
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VendorRegisterValues>({
    resolver: zodResolver(schema) as Resolver<VendorRegisterValues>,
    shouldFocusError: false,
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      panNumber: '',
      businessName: '',
      shopAddress: '',
      municipalityId: 0,
      wardId: 0,
      vendorDescription: '',
      password: '',
      confirmPassword: '',
    },
  });

  const inFlightRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');
  const municipalityId = useWatch({ control, name: 'municipalityId' });
  const wardId = useWatch({ control, name: 'wardId' });

  const submitValid = async (values: VendorRegisterValues) => {
    inFlightRef.current = true;
    onErrorSummary(null);
    onStatusMessage(null);
    setMorphStatus('loading');

    try {
      const response = await registerUser({
        role: 'VENDOR',
        name: values.name,
        email: values.email,
        phone: values.phone,
        panNumber: values.panNumber,
        businessName: values.businessName,
        shopAddress: values.shopAddress,
        wardId: values.wardId,
        vendorDescription: values.vendorDescription || undefined,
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
        VENDOR_FIELDS,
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
          inputMode="numeric"
          autoComplete="off"
          maxLength={15}
          label={tFields('panNumber')}
          required
          error={errors.panNumber?.message}
          disabled={isSubmitting}
          {...register('panNumber')}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FloatingField
          type="text"
          autoComplete="organization"
          maxLength={100}
          label={tFields('businessName')}
          required
          error={errors.businessName?.message}
          disabled={isSubmitting}
          {...register('businessName')}
        />

        <FloatingField
          type="text"
          autoComplete="street-address"
          maxLength={255}
          label={tFields('shopAddress')}
          required
          error={errors.shopAddress?.message}
          disabled={isSubmitting}
          {...register('shopAddress')}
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

      <Field
        label={tFields('vendorDescription')}
        error={errors.vendorDescription?.message}
      >
        <Textarea
          autoComplete="off"
          maxLength={1000}
          rows={3}
          placeholder={tFields('vendorDescriptionPlaceholder')}
          disabled={isSubmitting}
          {...register('vendorDescription')}
        />
      </Field>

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
        {isSubmitting ? tReg('submitting') : tReg('submitVendor')}
      </Button>
    </form>
  );
}
