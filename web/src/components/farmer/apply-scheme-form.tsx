'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import type { CatalogScheme } from '@/lib/catalog';
import { computeSchemeUnitEstimate } from '@/lib/claim-readiness';
import { createApplication } from '@/lib/farmer-client';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { FarmerDocumentType, UserDocument } from '@/lib/types/farmer';
import {
  createApplyFormSchema,
  type ApplyFormValues,
} from '@/lib/validation/farmer';
import { mapApiErrors } from '@/lib/validation/rules';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { ApplyConfirmModal, ApplyEstimateBox } from './apply-confirm-modal';
import { ApplyDocumentSelects } from './apply-doc-selects';

export interface ApplySchemeFormProps {
  scheme: CatalogScheme;
  initialDocuments: UserDocument[];
  allowedMaxUnits: number;
  defaultCitizenshipDocId: number | null;
  defaultLandDocId: number | null;
}

export function ApplySchemeForm({
  scheme,
  initialDocuments,
  allowedMaxUnits,
  defaultCitizenshipDocId,
  defaultLandDocId,
}: ApplySchemeFormProps) {
  const tApply = useTranslations('farmer.apply');
  const tCommon = useTranslations('common');
  const rawLocale = useLocale();
  const locale: AppLocale = rawLocale === 'ne' ? 'ne' : 'en';
  const { toast } = useToast();
  const router = useRouter();

  const [documents, setDocuments] = useState<UserDocument[]>(initialDocuments);
  const [uploadModalType, setUploadModalType] =
    useState<FarmerDocumentType | null>(null);
  const [pendingValues, setPendingValues] = useState<ApplyFormValues | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const hydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  const schema = useMemo(
    () =>
      createApplyFormSchema({
        maxUnits: allowedMaxUnits,
        messages: {
          unitsInvalid: tApply('validation.unitsInvalid'),
          unitsExceeded: tApply('validation.unitsExceeded', {
            max: allowedMaxUnits,
          }),
          landAreaLength: tApply('validation.landAreaLength'),
          remarksTooLong: tApply('validation.remarksTooLong'),
          citizenshipDocRequired: tApply('validation.citizenshipDocRequired'),
          landDocRequired: tApply('validation.landDocRequired'),
        },
      }),
    [allowedMaxUnits, tApply],
  );

  const {
    control,
    register,
    setValue,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<ApplyFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      requestedUnits: 1,
      landArea: '',
      remarks: '',
      citizenshipDocId: defaultCitizenshipDocId ?? 0,
      landCertificateDocId: defaultLandDocId ?? 0,
    },
  });

  const citizenshipDocs = documents.filter((d) => d.type === 'CITIZENSHIP');
  const landDocs = documents.filter((d) => d.type === 'LAND_CERTIFICATE');
  const watchedUnits = useWatch({ control, name: 'requestedUnits' });
  const estimate = computeSchemeUnitEstimate(scheme, Number(watchedUnits) || 1);

  const handleUploadedInModal = (doc: UserDocument) => {
    setDocuments((prev) => [doc, ...prev]);
    if (doc.type === 'CITIZENSHIP') {
      setValue('citizenshipDocId', doc.id, { shouldValidate: true });
    } else if (doc.type === 'LAND_CERTIFICATE') {
      setValue('landCertificateDocId', doc.id, { shouldValidate: true });
    }
    setUploadModalType(null);
  };

  const handleConfirmSubmit = async () => {
    if (!pendingValues) {
      return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      await createApplication({
        schemeId: scheme.id,
        requestedUnits: pendingValues.requestedUnits,
        citizenshipDocId: pendingValues.citizenshipDocId,
        landCertificateDocId: pendingValues.landCertificateDocId,
        landArea: pendingValues.landArea.trim(),
        remarks: pendingValues.remarks?.trim() || undefined,
      });
      setPendingValues(null);
      toast({ variant: 'success', title: tApply('submitSuccess') });
      router.push('/farmer/claims');
      router.refresh();
    } catch (error) {
      setPendingValues(null);
      if (error instanceof ApiError) {
        mapApiErrors(error.fieldErrors, setError);
        setServerError(error.message || tApply('submitError'));
        return;
      }
      setServerError(tApply('submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCitizenship = citizenshipDocs.find(
    (d) => d.id === Number(pendingValues?.citizenshipDocId),
  );
  const selectedLand = landDocs.find(
    (d) => d.id === Number(pendingValues?.landCertificateDocId),
  );

  return (
    <Card>
      <CardContent className="space-y-6 p-5">
        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form
          noValidate
          onSubmit={handleSubmit((values) => {
            setServerError(null);
            setPendingValues(values);
          })}
          className="space-y-5"
        >
          <ApplyDocumentSelects
            citizenshipDocs={citizenshipDocs}
            landDocs={landDocs}
            totalDocCount={documents.length}
            disabled={submitting}
            register={register}
            errors={errors}
            uploadModalType={uploadModalType}
            onOpenModal={setUploadModalType}
            onCloseModal={() => setUploadModalType(null)}
            onUploaded={handleUploadedInModal}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="apply-units"
              label={tApply('unitsLabel', { unit: scheme.unit.name })}
              hint={tApply('unitsHint', {
                max: formatLocaleNumber(allowedMaxUnits, locale),
              })}
              required
              error={errors.requestedUnits?.message}
            >
              <Input
                id="apply-units"
                type="number"
                min={1}
                max={allowedMaxUnits}
                step={1}
                disabled={submitting}
                hasError={Boolean(errors.requestedUnits)}
                className="min-h-[48px]"
                {...register('requestedUnits', { valueAsNumber: true })}
              />
            </Field>

            <Field
              id="apply-land-area"
              label={tApply('landAreaLabel')}
              hint={tApply('landAreaHint')}
              required
              error={errors.landArea?.message}
            >
              <Input
                id="apply-land-area"
                type="text"
                maxLength={100}
                placeholder={tApply('landAreaPlaceholder')}
                disabled={submitting}
                hasError={Boolean(errors.landArea)}
                className="min-h-[48px]"
                {...register('landArea')}
              />
            </Field>
          </div>

          <Field
            id="apply-remarks"
            label={tApply('remarksLabel')}
            hint={tApply('remarksHint')}
            error={errors.remarks?.message}
          >
            <Textarea
              id="apply-remarks"
              rows={3}
              maxLength={500}
              disabled={submitting}
              hasError={Boolean(errors.remarks)}
              {...register('remarks')}
            />
          </Field>

          <ApplyEstimateBox
            estimate={estimate}
            locale={locale}
            tApply={(key, values) => tApply(key, values)}
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              disabled={submitting || !hydrated}
              loading={submitting}
            >
              {tApply('reviewSubmitButton')}
            </Button>
          </div>
        </form>

        <ApplyConfirmModal
          pendingValues={pendingValues}
          scheme={scheme}
          citizenshipDocName={selectedCitizenship?.originalName ?? ''}
          landDocName={selectedLand?.originalName ?? ''}
          estimate={estimate}
          submitting={submitting}
          locale={locale}
          cancelLabel={tCommon('cancel')}
          tApply={(key, values) => tApply(key, values)}
          onClose={() => {
            if (!submitting) {
              setPendingValues(null);
            }
          }}
          onConfirm={handleConfirmSubmit}
        />
      </CardContent>
    </Card>
  );
}
