'use client';

import { useTranslations } from 'next-intl';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type {
  CatalogCategory,
  CatalogMunicipality,
  CatalogUnit,
  CatalogWard,
} from '@/lib/catalog';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { MunicipalityOptionGroup } from '@/lib/geo-utils';
import type { CreateSchemeFormValues } from '@/lib/validation/officer';
import { Field, Input, Select, Textarea } from '@/components/ui';

export interface CreateSchemeFieldsProps {
  isAdmin: boolean;
  watchedMunId: number;
  municipalityName: string | null;
  municipalityGroups: MunicipalityOptionGroup<CatalogMunicipality>[];
  wards: CatalogWard[];
  loadingWards: boolean;
  categories: CatalogCategory[];
  units: CatalogUnit[];
  tomorrowMin: string;
  locale: AppLocale;
  errors: FieldErrors<CreateSchemeFormValues>;
  register: UseFormRegister<CreateSchemeFormValues>;
  onMunicipalityChange: (nextMunStr: string) => void;
}

export function CreateSchemeFields({
  isAdmin,
  watchedMunId,
  municipalityName,
  municipalityGroups,
  wards,
  loadingWards,
  categories,
  units,
  tomorrowMin,
  locale,
  errors,
  register,
  onMunicipalityChange,
}: CreateSchemeFieldsProps) {
  const tNew = useTranslations('officer.schemeCreate');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field
        id="scheme-title"
        label={tNew('titleLabel')}
        hint={tNew('titleHint')}
        required
        error={errors.title?.message}
        className="sm:col-span-2"
      >
        <Input
          id="scheme-title"
          maxLength={200}
          hasError={Boolean(errors.title)}
          placeholder={tNew('titlePlaceholder')}
          {...register('title')}
        />
      </Field>

      <Field
        id="scheme-description"
        label={tNew('descriptionLabel')}
        required
        error={errors.description?.message}
        className="sm:col-span-2"
      >
        <Textarea
          id="scheme-description"
          rows={3}
          maxLength={5000}
          hasError={Boolean(errors.description)}
          placeholder={tNew('descriptionPlaceholder')}
          {...register('description')}
        />
      </Field>

      <Field
        id="scheme-municipality"
        label={tNew('municipalityLabel')}
        required
        error={errors.municipalityId?.message}
      >
        {isAdmin ? (
          <Select
            id="scheme-municipality"
            hasError={Boolean(errors.municipalityId)}
            value={String(watchedMunId || '')}
            onChange={(event) => onMunicipalityChange(event.target.value)}
          >
            {municipalityGroups.map((group) => (
              <optgroup key={group.key} label={group.label}>
                {group.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        ) : (
          <Input id="scheme-municipality" readOnly value={municipalityName || ''} />
        )}
      </Field>

      <Field
        id="scheme-ward"
        label={tNew('wardLabel')}
        hint={loadingWards ? tNew('wardsLoading') : tNew('wardHint')}
        error={errors.wardId?.message}
      >
        <Select id="scheme-ward" disabled={loadingWards} {...register('wardId')}>
          <option value="">{tNew('wholeMunicipalityOption')}</option>
          {wards.map((ward) => (
            <option key={ward.id} value={ward.id}>
              {tNew('wardOption', {
                ward: formatLocaleNumber(ward.wardNumber, locale),
              })}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        id="scheme-category"
        label={tNew('categoryLabel')}
        required
        error={errors.categoryId?.message}
      >
        <Select
          id="scheme-category"
          hasError={Boolean(errors.categoryId)}
          {...register('categoryId', { valueAsNumber: true })}
        >
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        id="scheme-unit"
        label={tNew('unitLabel')}
        required
        error={errors.unitId?.message}
      >
        <Select
          id="scheme-unit"
          hasError={Boolean(errors.unitId)}
          {...register('unitId', { valueAsNumber: true })}
        >
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.name} ({unit.symbol})
            </option>
          ))}
        </Select>
      </Field>

      <Field
        id="scheme-percentage"
        label={tNew('percentageLabel')}
        hint={tNew('percentageHint')}
        required
        error={errors.subsidyPercentage?.message}
      >
        <Input
          id="scheme-percentage"
          type="text"
          inputMode="decimal"
          hasError={Boolean(errors.subsidyPercentage)}
          placeholder={tNew('percentagePlaceholder')}
          {...register('subsidyPercentage')}
        />
      </Field>

      <Field
        id="scheme-max-amount"
        label={tNew('maxAmountLabel')}
        hint={tNew('maxAmountHint')}
        required
        error={errors.maxAmount?.message}
      >
        <Input
          id="scheme-max-amount"
          type="text"
          inputMode="decimal"
          hasError={Boolean(errors.maxAmount)}
          placeholder={tNew('maxAmountPlaceholder')}
          {...register('maxAmount')}
        />
      </Field>

      <Field
        id="scheme-standard-price"
        label={tNew('benchmarkPriceLabel')}
        hint={tNew('benchmarkPriceHint')}
        error={errors.standardPrice?.message}
      >
        <Input
          id="scheme-standard-price"
          type="text"
          inputMode="decimal"
          hasError={Boolean(errors.standardPrice)}
          placeholder={tNew('benchmarkPricePlaceholder')}
          {...register('standardPrice')}
        />
      </Field>

      <Field
        id="scheme-total-quota"
        label={tNew('totalQuotaLabel')}
        required
        error={errors.totalQuota?.message}
      >
        <Input
          id="scheme-total-quota"
          type="text"
          inputMode="numeric"
          hasError={Boolean(errors.totalQuota)}
          {...register('totalQuota')}
        />
      </Field>

      <Field
        id="scheme-per-farmer-limit"
        label={tNew('perFarmerLimitLabel')}
        hint={tNew('perFarmerLimitHint')}
        error={errors.perFarmerLimit?.message}
      >
        <Input
          id="scheme-per-farmer-limit"
          type="text"
          inputMode="numeric"
          hasError={Boolean(errors.perFarmerLimit)}
          {...register('perFarmerLimit')}
        />
      </Field>

      <Field
        id="scheme-fiscal-year"
        label={tNew('fiscalYearLabel')}
        hint={tNew('fiscalYearHint')}
        required
        error={errors.fiscalYear?.message}
      >
        <Input
          id="scheme-fiscal-year"
          maxLength={30}
          hasError={Boolean(errors.fiscalYear)}
          placeholder={tNew('fiscalYearPlaceholder')}
          {...register('fiscalYear')}
        />
      </Field>

      <Field
        id="scheme-deadline"
        label={tNew('deadlineLabel')}
        hint={tNew('deadlineHint')}
        required
        error={errors.deadline?.message}
      >
        <Input
          id="scheme-deadline"
          type="date"
          min={tomorrowMin}
          hasError={Boolean(errors.deadline)}
          {...register('deadline')}
        />
      </Field>

      <Field
        id="scheme-status"
        label={tNew('statusLabel')}
        required
        error={errors.status?.message}
      >
        <Select id="scheme-status" {...register('status')}>
          <option value="ACTIVE">{tNew('statusActiveOption')}</option>
          <option value="DRAFT">{tNew('statusDraftOption')}</option>
        </Select>
      </Field>
    </div>
  );
}
