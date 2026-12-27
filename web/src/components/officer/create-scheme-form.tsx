'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { fetchWardsByMunicipality } from '@/lib/auth-client';
import type {
  CatalogCategory,
  CatalogMunicipality,
  CatalogUnit,
  CatalogWard,
} from '@/lib/catalog';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { groupMunicipalities } from '@/lib/geo-utils';
import { createScheme, isPhoneNotVerifiedError } from '@/lib/officer-client';
import {
  buildCreateSchemePayload,
  parseOptionalSchemeNumber,
} from '@/lib/officer-normalizers';
import type { CreateSchemePayload } from '@/lib/types/officer';
import {
  createSchemeSchema,
  getTomorrowDateInputMin,
  type CreateSchemeFormValues,
} from '@/lib/validation/officer';
import { mapApiErrors } from '@/lib/validation/rules';
import { Button, useToast } from '@/components/ui';
import { CreateSchemeConfirmModal } from './create-scheme-confirm-modal';
import { CreateSchemeFields } from './create-scheme-fields';
import { OfficerPhoneBlockedNotice } from './officer-phone-blocked';
import { SchemePreviewCard } from './scheme-preview-card';

export interface CreateSchemeFormProps {
  isAdmin: boolean;
  municipalityId?: number;
  municipalityName: string | null;
  municipalities: CatalogMunicipality[];
  initialWards: CatalogWard[];
  categories: CatalogCategory[];
  units: CatalogUnit[];
  locale: AppLocale;
}

export function CreateSchemeForm({
  isAdmin,
  municipalityId,
  municipalityName,
  municipalities,
  initialWards,
  categories,
  units,
  locale,
}: CreateSchemeFormProps) {
  const tNew = useTranslations('officer.schemeCreate');
  const { toast } = useToast();
  const router = useRouter();

  const [wards, setWards] = useState<CatalogWard[]>(initialWards);
  const [loadingWards, setLoadingWards] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [phoneBlockedMsg, setPhoneBlockedMsg] = useState<string | null>(null);
  const [pendingPayload, setPendingPayload] =
    useState<CreateSchemePayload | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const tomorrowMin = useMemo(() => getTomorrowDateInputMin(), []);
  const groups = useMemo(
    () => groupMunicipalities(municipalities),
    [municipalities],
  );

  const schema = useMemo(
    () =>
      createSchemeSchema({
        titleLength: tNew('validation.titleLength'),
        descriptionRequired: tNew('validation.descriptionRequired'),
        municipalityRequired: tNew('validation.municipalityRequired'),
        categoryRequired: tNew('validation.categoryRequired'),
        unitRequired: tNew('validation.unitRequired'),
        percentageRange: tNew('validation.percentageRange'),
        maxAmountPositive: tNew('validation.maxAmountPositive'),
        standardPricePositive: tNew('validation.standardPricePositive'),
        totalQuotaPositive: tNew('validation.totalQuotaPositive'),
        perFarmerLimitPositive: tNew('validation.perFarmerLimitPositive'),
        perFarmerLimitExceedsQuota: tNew(
          'validation.perFarmerLimitExceedsQuota',
        ),
        fiscalYearRequired: tNew('validation.fiscalYearRequired'),
        deadlineFuture: tNew('validation.deadlineFuture'),
      }),
    [tNew],
  );

  const {
    control,
    register,
    setValue,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateSchemeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      description: '',
      municipalityId: municipalityId ?? (municipalities[0]?.id || 0),
      wardId: '',
      categoryId: categories[0]?.id || 0,
      unitId: units[0]?.id || 0,
      subsidyPercentage: '',
      maxAmount: '',
      standardPrice: '',
      totalQuota: '',
      perFarmerLimit: '1',
      fiscalYear: '',
      deadline: '',
      status: 'ACTIVE',
    },
  });

  const watchedMunId = useWatch({ control, name: 'municipalityId' });
  const watchedRate = useWatch({ control, name: 'subsidyPercentage' }) ?? '';
  const watchedMaxGrant = useWatch({ control, name: 'maxAmount' }) ?? '';
  const watchedBenchmark = useWatch({ control, name: 'standardPrice' }) ?? '';

  if (phoneBlockedMsg) {
    return <OfficerPhoneBlockedNotice apiMessage={phoneBlockedMsg} />;
  }

  const handleMunicipalityChange = async (nextMunStr: string) => {
    const nextMunId = Number.parseInt(nextMunStr, 10) || 0;
    setValue('municipalityId', nextMunId, { shouldValidate: true });
    setValue('wardId', '');
    if (nextMunId <= 0) {
      setWards([]);
      return;
    }
    setLoadingWards(true);
    try {
      setWards(await fetchWardsByMunicipality(nextMunId));
    } catch {
      setWards([]);
    } finally {
      setLoadingWards(false);
    }
  };

  const onValidSubmit = (values: CreateSchemeFormValues) => {
    setServerError(null);
    setPendingPayload(buildCreateSchemePayload(values));
  };

  const handleConfirmCreate = async () => {
    if (!pendingPayload) return;
    setSubmitting(true);
    setServerError(null);
    try {
      await createScheme(pendingPayload);
      setPendingPayload(null);
      toast({ variant: 'success', title: tNew('createSuccess') });
      router.push(
        isAdmin && pendingPayload.municipalityId
          ? `/officer/schemes?municipalityId=${pendingPayload.municipalityId}`
          : '/officer/schemes',
      );
      router.refresh();
    } catch (error) {
      setPendingPayload(null);
      if (isPhoneNotVerifiedError(error)) {
        setPhoneBlockedMsg((error as ApiError).message);
        return;
      }
      if (error instanceof ApiError) {
        mapApiErrors(error.fieldErrors, setError);
        setServerError(error.message || tNew('createError'));
        return;
      }
      setServerError(tNew('createError'));
    } finally {
      setSubmitting(false);
    }
  };

  const backHref =
    isAdmin && municipalityId
      ? `/officer/schemes?municipalityId=${municipalityId}`
      : '/officer/schemes';
  const selectedMunName =
    (isAdmin
      ? municipalities.find((m) => m.id === Number(watchedMunId))?.name
      : municipalityName) || '—';
  const selectedWardObj = pendingPayload?.wardId
    ? wards.find((w) => w.id === pendingPayload.wardId)
    : null;
  const wardLabel = selectedWardObj
    ? tNew('wardOption', {
        ward: formatLocaleNumber(selectedWardObj.wardNumber, locale),
      })
    : tNew('wholeMunicipalityOption');
  const selectedCategoryName =
    categories.find((c) => c.id === pendingPayload?.categoryId)?.name ?? '—';
  const selectedUnitSymbol =
    units.find((u) => u.id === pendingPayload?.unitId)?.symbol ?? '';

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{tNew('backToSchemes')}</span>
      </Link>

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
        onSubmit={handleSubmit(onValidSubmit)}
        className="space-y-5"
      >
        <CreateSchemeFields
          isAdmin={isAdmin}
          watchedMunId={watchedMunId}
          municipalityName={municipalityName}
          municipalityGroups={groups}
          wards={wards}
          loadingWards={loadingWards}
          categories={categories}
          units={units}
          tomorrowMin={tomorrowMin}
          locale={locale}
          errors={errors}
          register={register}
          onMunicipalityChange={(val) => void handleMunicipalityChange(val)}
        />

        <SchemePreviewCard
          subsidyPercentage={parseOptionalSchemeNumber(watchedRate)}
          maxAmount={parseOptionalSchemeNumber(watchedMaxGrant)}
          standardPrice={parseOptionalSchemeNumber(watchedBenchmark)}
          locale={locale}
        />

        <div className="flex justify-end">
          <Button type="submit" size="lg">
            {tNew('reviewSubmitButton')}
          </Button>
        </div>
      </form>

      {pendingPayload ? (
        <CreateSchemeConfirmModal
          open
          payload={pendingPayload}
          municipalityName={selectedMunName}
          wardLabel={wardLabel}
          categoryName={selectedCategoryName}
          unitSymbol={selectedUnitSymbol}
          locale={locale}
          submitting={submitting}
          onClose={() => setPendingPayload(null)}
          onConfirm={handleConfirmCreate}
        />
      ) : null}
    </div>
  );
}
