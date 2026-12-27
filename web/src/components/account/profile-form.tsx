'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { updateProfile } from '@/lib/farmer-client';
import {
  createProfileFormSchema,
  type ProfileFormValues,
} from '@/lib/validation/farmer';
import { mapApiErrors } from '@/lib/validation/rules';
import { Button, Field, Input, useToast } from '@/components/ui';

export interface ProfileEditFormProps {
  initialName: string;
  initialCitizenshipNumber: string | null | undefined;
  isFarmer: boolean;
}

export function ProfileEditForm({
  initialName,
  initialCitizenshipNumber,
  isFarmer,
}: ProfileEditFormProps) {
  const tAccount = useTranslations('account');
  const tVal = useTranslations('auth.validation');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      createProfileFormSchema({
        nameInvalid: tVal('nameInvalid'),
        citizenshipInvalid: tVal('citizenshipInvalid'),
      }),
    [tVal],
  );

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initialName,
      citizenshipNumber: initialCitizenshipNumber ?? '',
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    setServerError(null);
    const trimmedName = values.name.trim();
    const trimmedCitizenship = values.citizenshipNumber?.trim() || undefined;

    try {
      await updateProfile({
        name: trimmedName,
        ...(isFarmer && trimmedCitizenship
          ? { citizenshipNumber: trimmedCitizenship }
          : {}),
      });
      toast({
        variant: 'success',
        title: tAccount('profileSaved'),
      });
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        mapApiErrors(error.fieldErrors, setError);
        setServerError(error.message || tAccount('profileSaveError'));
        return;
      }
      setServerError(tAccount('profileSaveError'));
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
      aria-describedby={serverError ? 'profile-server-error' : undefined}
    >
      {serverError ? (
        <div
          id="profile-server-error"
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-text"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <span>{serverError}</span>
        </div>
      ) : null}

      <Field
        id="profile-name"
        label={tAccount('nameLabel')}
        required
        error={errors.name?.message}
      >
        <Input
          id="profile-name"
          type="text"
          maxLength={100}
          autoComplete="name"
          hasError={Boolean(errors.name)}
          {...register('name')}
        />
      </Field>

      {isFarmer ? (
        <Field
          id="profile-citizenship"
          label={tAccount('citizenshipLabel')}
          hint={tAccount('citizenshipHint')}
          error={errors.citizenshipNumber?.message}
        >
          <Input
            id="profile-citizenship"
            type="text"
            maxLength={30}
            hasError={Boolean(errors.citizenshipNumber)}
            {...register('citizenshipNumber')}
          />
        </Field>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" loading={isSubmitting}>
          {tCommon('save')}
        </Button>
      </div>
    </form>
  );
}
