'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { setWard } from '@/lib/farmer-client';
import {
  createWardFormSchema,
  type WardFormValues,
} from '@/lib/validation/farmer';
import { mapApiErrors } from '@/lib/validation/rules';
import { MunicipalityWardFields } from '@/components/auth/municipality-ward-fields';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

export function SetWardForm() {
  const tFarmer = useTranslations('farmer.overview');
  const tVal = useTranslations('auth.validation');
  const { toast } = useToast();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      createWardFormSchema({
        municipalityRequired: tVal('municipalityRequired'),
        wardRequired: tVal('wardRequired'),
      }),
    [tVal],
  );

  const {
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<WardFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { municipalityId: 0, wardId: 0 },
  });

  const municipalityId = useWatch({ control, name: 'municipalityId' }) ?? 0;
  const wardId = useWatch({ control, name: 'wardId' }) ?? 0;

  const onSubmit = async (values: WardFormValues) => {
    setServerError(null);
    try {
      const result = await setWard(values.wardId);
      toast({
        variant: 'success',
        title: result.message || tFarmer('wardSaved'),
      });
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        mapApiErrors(error.fieldErrors, setError);
        setServerError(error.message || tFarmer('wardSaveError'));
        return;
      }
      setServerError(tFarmer('wardSaveError'));
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
      aria-describedby={serverError ? 'set-ward-error' : undefined}
    >
      <p className="rounded-md border border-info/30 bg-info-soft px-3.5 py-2.5 text-sm text-text">
        {tFarmer('wardOnceNotice')}
      </p>

      {serverError ? (
        <div
          id="set-ward-error"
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

      <MunicipalityWardFields
        municipalityId={municipalityId}
        wardId={wardId}
        onMunicipalityChange={(id) =>
          setValue('municipalityId', id, { shouldValidate: true })
        }
        onWardChange={(id) => setValue('wardId', id, { shouldValidate: true })}
        municipalityError={errors.municipalityId?.message}
        wardError={errors.wardId?.message}
        disabled={isSubmitting}
      />

      <Button type="submit" size="lg" loading={isSubmitting}>
        {tFarmer('saveWardButton')}
      </Button>
    </form>
  );
}
