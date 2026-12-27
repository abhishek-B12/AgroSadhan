'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Info } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import {
  createVendorProfileSchema,
  type VendorProfileFormValues,
} from '@/lib/validation/vendor';
import { mapApiErrors } from '@/lib/validation/rules';
import { updateVendorProfile } from '@/lib/vendor-client';
import {
  Button,
  Field,
  Input,
  Modal,
  Textarea,
  useToast,
} from '@/components/ui';

export interface VendorProfileFormProps {
  initialBusinessName: string;
  initialPanNumber: string;
  initialShopAddress: string;
  initialDescription: string;
  isVerified?: boolean;
}

export function VendorProfileForm({
  initialBusinessName,
  initialPanNumber,
  initialShopAddress,
  initialDescription,
  isVerified = false,
}: VendorProfileFormProps) {
  const tProfile = useTranslations('vendor.profile');
  const tCommon = useTranslations('common');
  const rawLocale = useLocale();
  const locale: AppLocale = rawLocale === 'ne' ? 'ne' : 'en';
  const { toast } = useToast();
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sentToReview, setSentToReview] = useState(false);
  const [pendingValues, setPendingValues] =
    useState<VendorProfileFormValues | null>(null);

  const schema = useMemo(
    () =>
      createVendorProfileSchema({
        businessNameLength: tProfile('validation.businessNameLength'),
        panInvalid: tProfile('validation.panInvalid'),
        shopAddressLength: tProfile('validation.shopAddressLength'),
        descriptionMax: tProfile('validation.descriptionMax'),
      }),
    [tProfile],
  );

  const {
    control,
    register,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<VendorProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      businessName: initialBusinessName,
      panNumber: initialPanNumber,
      shopAddress: initialShopAddress,
      description: initialDescription,
    },
  });

  const watchedDesc = useWatch({ control, name: 'description' }) ?? '';

  const commitSave = async (values: VendorProfileFormValues) => {
    setServerError(null);
    setSaving(true);
    try {
      const updated = await updateVendorProfile({
        businessName: values.businessName.trim(),
        panNumber: values.panNumber,
        shopAddress: values.shopAddress.trim(),
        description: values.description?.trim() ?? '',
      });
      setPendingValues(null);
      if (updated.reReviewTriggered) {
        setSentToReview(true);
        toast({ variant: 'warning', title: tProfile('reviewPendingBanner') });
      } else {
        toast({ variant: 'success', title: tProfile('saveSuccess') });
      }
      router.refresh();
    } catch (error) {
      setPendingValues(null);
      if (error instanceof ApiError) {
        mapApiErrors(error.fieldErrors, setError);
        setServerError(error.message || tProfile('saveError'));
        return;
      }
      setServerError(tProfile('saveError'));
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = async (values: VendorProfileFormValues) => {
    const businessChanged =
      values.businessName.trim() !== initialBusinessName.trim();
    const panChanged = values.panNumber.trim() !== initialPanNumber.trim();
    if (isVerified && !sentToReview && (businessChanged || panChanged)) {
      setPendingValues(values);
      return;
    }
    await commitSave(values);
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-md border border-info/30 bg-info-soft px-3.5 py-2.5 text-sm text-text"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
        <span>{tProfile('reviewImpactNote')}</span>
      </div>

      {sentToReview ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-warning/40 bg-warning-soft px-3.5 py-2.5 text-sm font-medium text-text"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{tProfile('reviewPendingBanner')}</span>
        </div>
      ) : null}

      {serverError ? (
        <div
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="vendor-business-name"
          label={tProfile('businessNameLabel')}
          hint={tProfile('businessNameHint')}
          required
          error={errors.businessName?.message}
        >
          <Input
            id="vendor-business-name"
            type="text"
            maxLength={100}
            disabled={saving}
            hasError={Boolean(errors.businessName)}
            {...register('businessName')}
          />
        </Field>

        <Field
          id="vendor-pan"
          label={tProfile('panLabel')}
          hint={tProfile('panHint')}
          required
          error={errors.panNumber?.message}
        >
          <Input
            id="vendor-pan"
            type="text"
            inputMode="numeric"
            maxLength={12}
            disabled={saving}
            hasError={Boolean(errors.panNumber)}
            {...register('panNumber')}
          />
        </Field>
      </div>

      <Field
        id="vendor-shop-address"
        label={tProfile('shopAddressLabel')}
        hint={tProfile('shopAddressHint')}
        required
        error={errors.shopAddress?.message}
      >
        <Input
          id="vendor-shop-address"
          type="text"
          maxLength={255}
          disabled={saving}
          hasError={Boolean(errors.shopAddress)}
          {...register('shopAddress')}
        />
      </Field>

      <Field
        id="vendor-description"
        label={tProfile('descriptionLabel')}
        hint={tProfile('descriptionCounter', {
          count: formatLocaleNumber(watchedDesc.length, locale),
          max: formatLocaleNumber(1000, locale),
        })}
        error={errors.description?.message}
      >
        <Textarea
          id="vendor-description"
          rows={3}
          maxLength={1000}
          disabled={saving}
          hasError={Boolean(errors.description)}
          {...register('description')}
        />
      </Field>

      <div className="flex justify-end">
        <Button type="submit" loading={saving} disabled={saving}>
          {tCommon('save')}
        </Button>
      </div>

      <Modal
        open={pendingValues !== null}
        onClose={() => {
          if (!saving) setPendingValues(null);
        }}
        title={tProfile('reReviewConfirmTitle')}
        description={tProfile('reReviewConfirmBody')}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => setPendingValues(null)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={saving}
              disabled={saving}
              onClick={() => {
                if (pendingValues) void commitSave(pendingValues);
              }}
            >
              {tProfile('reReviewConfirmAction')}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-text-muted">
          {tProfile('reviewImpactNote')}
        </p>
      </Modal>
    </form>
  );
}
