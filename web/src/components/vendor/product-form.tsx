'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import type { CatalogCategory, CatalogUnit } from '@/lib/catalog';
import { computeSellingPrice } from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import type { VendorProduct } from '@/lib/types/vendor';
import {
  createVendorProductSchema,
  type VendorProductFormValues,
} from '@/lib/validation/vendor';
import { mapApiErrors } from '@/lib/validation/rules';
import {
  createProduct,
  parseVendorBlockedWriteError,
  updateProduct,
  uploadProductImage,
} from '@/lib/vendor-client';
import { Button, Card, CardContent, useToast } from '@/components/ui';
import {
  ProductFormBanners,
  ProductFormFields,
} from './product-form-fields';
import { ProductImageSection } from './product-image-section';

export interface VendorProductFormProps {
  mode: 'create' | 'edit';
  categories: CatalogCategory[];
  units: CatalogUnit[];
  isVerified: boolean;
  initialProduct?: VendorProduct;
}

export function VendorProductForm({
  mode,
  categories,
  units,
  isVerified,
  initialProduct,
}: VendorProductFormProps) {
  const tForm = useTranslations('vendor.productForm');
  const rawLocale = useLocale();
  const locale: AppLocale = rawLocale === 'ne' ? 'ne' : 'en';
  const { toast } = useToast();
  const router = useRouter();

  const [savedProduct, setSavedProduct] = useState<VendorProduct | null>(
    initialProduct ?? null,
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [retryImageUpload, setRetryImageUpload] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [blockedUnverified, setBlockedUnverified] = useState(!isVerified);

  const schema = useMemo(
    () =>
      createVendorProductSchema({
        titleLength: tForm('validation.titleLength'),
        descriptionLength: tForm('validation.descriptionLength'),
        categoryRequired: tForm('validation.categoryRequired'),
        unitRequired: tForm('validation.unitRequired'),
        pricePositive: tForm('validation.pricePositive'),
        discountRange: tForm('validation.discountRange'),
        stockNonNegative: tForm('validation.stockNonNegative'),
      }),
    [tForm],
  );

  const {
    control,
    register,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<VendorProductFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: initialProduct?.title ?? '',
      description: initialProduct?.description ?? '',
      categoryId: initialProduct?.categoryId ?? (categories[0]?.id || 0),
      unitId: initialProduct?.unitId ?? (units[0]?.id || 0),
      price: initialProduct?.price ?? 0,
      discountPercent: initialProduct?.discountPercent ?? 0,
      stockQuantity: initialProduct?.stockQuantity ?? 0,
    },
  });

  const watchedTitle = useWatch({ control, name: 'title' }) ?? '';
  const watchedDesc = useWatch({ control, name: 'description' }) ?? '';
  const watchedPrice = Number(useWatch({ control, name: 'price' }));
  const watchedDiscount = Number(
    useWatch({ control, name: 'discountPercent' }),
  );
  const sellingPricePreview = useMemo(() => {
    if (!Number.isFinite(watchedPrice) || watchedPrice <= 0) {
      return null;
    }
    const safeDiscount = Number.isFinite(watchedDiscount)
      ? Math.min(100, Math.max(0, watchedDiscount))
      : 0;
    return computeSellingPrice(watchedPrice, safeDiscount);
  }, [watchedPrice, watchedDiscount]);

  const activeMode: 'create' | 'edit' = savedProduct ? 'edit' : mode;
  const formDisabled = !isVerified || submitting || blockedUnverified;

  const onSubmit = async (values: VendorProductFormValues) => {
    setServerError(null);
    setRetryImageUpload(false);
    if (imageError && !selectedFile) {
      return;
    }

    setSubmitting(true);
    try {
      if (!savedProduct) {
        const created = await createProduct({
          title: values.title.trim(),
          description: values.description.trim(),
          categoryId: values.categoryId,
          unitId: values.unitId,
          price: values.price,
          discountPercent: values.discountPercent,
          stockQuantity: values.stockQuantity,
        });
        setSavedProduct(created);
        if (typeof window !== 'undefined') {
          window.history.replaceState(
            null,
            '',
            `/${locale}/vendor/products/${created.id}/edit`,
          );
        }

        if (selectedFile) {
          try {
            const imgRes = await uploadProductImage(created.id, selectedFile);
            setSavedProduct((prev) =>
              prev ? { ...prev, imageUrl: imgRes.imageUrl } : prev,
            );
            setSelectedFile(null);
            setImageError(null);
          } catch (uploadErr) {
            const blocked = parseVendorBlockedWriteError(uploadErr);
            const msg = blocked
              ? blocked.message
              : uploadErr instanceof ApiError
                ? uploadErr.message
                : tForm('imageUploadError');
            setImageError(msg);
            setRetryImageUpload(true);
            toast({ variant: 'warning', title: tForm('savedButImageFailed') });
            return;
          }
        }

        toast({ variant: 'success', title: tForm('createSuccess') });
        router.push('/vendor/products');
        router.refresh();
        return;
      }

      const updated = await updateProduct(savedProduct.id, {
        title: values.title.trim(),
        description: values.description.trim(),
        categoryId: values.categoryId,
        unitId: values.unitId,
        price: values.price,
        discountPercent: values.discountPercent,
        stockQuantity: values.stockQuantity,
      });
      setSavedProduct((prev) =>
        prev
          ? {
              ...updated,
              isFlagged: prev.isFlagged,
              flagReason: prev.flagReason,
              flaggedAt: prev.flaggedAt,
            }
          : updated,
      );
      toast({ variant: 'success', title: tForm('updateSuccess') });
      router.push('/vendor/products');
      router.refresh();
    } catch (error) {
      const blocked = parseVendorBlockedWriteError(error);
      if (blocked) {
        if (blocked.reason === 'unverified') setBlockedUnverified(true);
        setServerError(blocked.message);
        return;
      }
      if (error instanceof ApiError) {
        mapApiErrors(error.fieldErrors, setError);
        setServerError(error.message || tForm('saveError'));
        return;
      }
      setServerError(tForm('saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-6 p-5">
        <ProductFormBanners
          blockedUnverified={blockedUnverified}
          savedProduct={savedProduct}
          serverError={serverError}
          locale={locale}
        />

        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-5"
        >
          <ProductFormFields
            categories={categories}
            units={units}
            disabled={formDisabled}
            register={register}
            errors={errors}
            descLength={watchedDesc.length}
            sellingPricePreview={sellingPricePreview}
            locale={locale}
          />

          <ProductImageSection
            productId={savedProduct?.id ?? null}
            productTitle={watchedTitle}
            imageUrl={savedProduct?.imageUrl ?? null}
            selectedFile={selectedFile}
            disabled={formDisabled}
            externalError={imageError}
            showRetry={retryImageUpload}
            onFileChange={(file, clientErr) => {
              setSelectedFile(file);
              setImageError(clientErr);
              setRetryImageUpload(false);
            }}
            onUploaded={(nextImageUrl) => {
              setSavedProduct((prev) =>
                prev ? { ...prev, imageUrl: nextImageUrl } : prev,
              );
              setSelectedFile(null);
              setImageError(null);
              setRetryImageUpload(false);
            }}
            onUploadError={(msg) => {
              setImageError(msg);
              setRetryImageUpload(true);
            }}
          />

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Link
              href="/vendor/products"
              className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-surface-2"
            >
              {tForm('backToProducts')}
            </Link>
            <Button type="submit" loading={submitting} disabled={formDisabled}>
              {activeMode === 'create'
                ? tForm('createSubmitButton')
                : tForm('updateSubmitButton')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
