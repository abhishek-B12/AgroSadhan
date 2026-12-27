'use client';

import { AlertCircle, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Link } from '@/i18n/navigation';
import type { CatalogCategory, CatalogUnit } from '@/lib/catalog';
import {
  formatDate,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { VendorProduct } from '@/lib/types/vendor';
import type { VendorProductFormValues } from '@/lib/validation/vendor';
import { Field, Input, Select, Textarea } from '@/components/ui';

export function ProductFormBanners({
  blockedUnverified,
  savedProduct,
  serverError,
  locale,
}: {
  blockedUnverified: boolean;
  savedProduct: VendorProduct | null;
  serverError: string | null;
  locale: AppLocale;
}) {
  const tForm = useTranslations('vendor.productForm');

  return (
    <>
      {blockedUnverified ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-text"
        >
          <span className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <span>{tForm('unverifiedNotice')}</span>
          </span>
          <Link
            href="/vendor/documents"
            className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-primary hover:border-primary"
          >
            {tForm('goDocumentsLink')}
          </Link>
        </div>
      ) : null}

      {savedProduct?.isFlagged ? (
        <div
          role="note"
          className="space-y-1.5 rounded-md border border-danger/45 bg-danger-soft p-4 text-sm text-text"
        >
          <p className="flex items-center gap-2 font-bold">
            <Flag className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            <span>{tForm('flaggedWarningHeading')}</span>
          </p>
          <p>
            <strong>{tForm('flaggedReasonLabel')}: </strong>
            <span>{savedProduct.flagReason || tForm('flaggedNoReason')}</span>
          </p>
          {savedProduct.flaggedAt ? (
            <p className="text-xs text-text-muted">
              {tForm('flaggedAtLabel', {
                date: formatDate(savedProduct.flaggedAt, locale),
              })}
            </p>
          ) : null}
          <p className="font-medium">{tForm('flaggedHiddenGuidance')}</p>
        </div>
      ) : null}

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
    </>
  );
}

export function ProductFormFields({
  categories,
  units,
  disabled,
  register,
  errors,
  descLength,
  sellingPricePreview,
  locale,
}: {
  categories: CatalogCategory[];
  units: CatalogUnit[];
  disabled: boolean;
  register: UseFormRegister<VendorProductFormValues>;
  errors: FieldErrors<VendorProductFormValues>;
  descLength: number;
  sellingPricePreview: number | null;
  locale: AppLocale;
}) {
  const tForm = useTranslations('vendor.productForm');

  return (
    <>
      <Field
        id="product-title"
        label={tForm('titleLabel')}
        hint={tForm('titleHint')}
        required
        error={errors.title?.message}
      >
        <Input
          id="product-title"
          type="text"
          maxLength={150}
          disabled={disabled}
          hasError={Boolean(errors.title)}
          {...register('title')}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="product-category"
          label={tForm('categoryLabel')}
          required
          error={errors.categoryId?.message}
        >
          <Select
            id="product-category"
            disabled={disabled}
            hasError={Boolean(errors.categoryId)}
            {...register('categoryId', { valueAsNumber: true })}
          >
            <option value={0}>{tForm('categoryPlaceholder')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          id="product-unit"
          label={tForm('unitLabel')}
          required
          error={errors.unitId?.message}
        >
          <Select
            id="product-unit"
            disabled={disabled}
            hasError={Boolean(errors.unitId)}
            {...register('unitId', { valueAsNumber: true })}
          >
            <option value={0}>{tForm('unitPlaceholder')}</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name} ({unit.symbol})
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field
        id="product-description"
        label={tForm('descriptionLabel')}
        hint={tForm('descriptionCounter', {
          count: formatLocaleNumber(descLength, locale),
          max: formatLocaleNumber(5000, locale),
        })}
        required
        error={errors.description?.message}
      >
        <Textarea
          id="product-description"
          rows={4}
          maxLength={5000}
          disabled={disabled}
          hasError={Boolean(errors.description)}
          {...register('description')}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field
          id="product-price"
          label={tForm('priceLabel')}
          hint={tForm('priceHint')}
          required
          error={errors.price?.message}
        >
          <Input
            id="product-price"
            type="number"
            step="0.01"
            disabled={disabled}
            hasError={Boolean(errors.price)}
            {...register('price', { valueAsNumber: true })}
          />
        </Field>

        <Field
          id="product-discount"
          label={tForm('discountLabel')}
          hint={tForm('discountHint')}
          error={errors.discountPercent?.message}
        >
          <Input
            id="product-discount"
            type="number"
            step="0.01"
            min={0}
            max={100}
            disabled={disabled}
            hasError={Boolean(errors.discountPercent)}
            {...register('discountPercent', { valueAsNumber: true })}
          />
        </Field>

        <Field
          id="product-stock"
          label={tForm('stockLabel')}
          hint={tForm('stockHint')}
          required
          error={errors.stockQuantity?.message}
        >
          <Input
            id="product-stock"
            type="number"
            step={1}
            min={0}
            disabled={disabled}
            hasError={Boolean(errors.stockQuantity)}
            {...register('stockQuantity', { valueAsNumber: true })}
          />
        </Field>
      </div>

      <div className="rounded-md border border-border bg-surface-2 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-text">
            {tForm('previewSellingLabel')}
          </span>
          <span
            data-testid="selling-price-preview"
            className="text-lg font-extrabold text-primary"
          >
            {sellingPricePreview !== null
              ? formatMoney(sellingPricePreview, locale)
              : '—'}
          </span>
        </div>
        <p className="mt-1 text-xs text-text-muted">
          {tForm('priceRevalidationNote')}
        </p>
      </div>
    </>
  );
}
