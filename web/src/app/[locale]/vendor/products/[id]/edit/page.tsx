import { AlertCircle, ArrowLeft } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { getCategories, getUnits } from '@/lib/catalog';
import { parsePositiveIntParam } from '@/lib/catalog-query';
import { getProfile } from '@/lib/farmer';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { getMyProduct } from '@/lib/vendor';
import { Card, CardContent } from '@/components/ui';
import { VendorProductForm } from '@/components/vendor/product-form';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: rawId } = await params;
  const productId = parsePositiveIntParam(rawId);
  if (!productId) {
    notFound();
  }
  const tForm = await getTranslations({
    locale,
    namespace: 'vendor.productForm',
  });
  return buildPageMetadata({
    locale,
    path: `/vendor/products/${productId}/edit`,
    title: tForm('editMetaTitle'),
    description: tForm('editMetaDescription'),
  });
}

export default async function EditVendorProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id: rawId } = await params;
  const productId = parsePositiveIntParam(rawId);
  if (!productId) {
    notFound();
  }

  await requireRole(['VENDOR'], `/vendor/products/${productId}/edit`);

  const tForm = await getTranslations('vendor.productForm');

  let productLookupError: 'forbidden' | 'not_found' | null = null;
  let product: Awaited<ReturnType<typeof getMyProduct>> = null;

  try {
    product = await getMyProduct(productId);
    if (!product) {
      productLookupError = 'not_found';
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      productLookupError = 'forbidden';
    } else {
      throw error;
    }
  }

  const [profile, categories, units] = await Promise.all([
    getProfile(),
    getCategories().catch(() => []),
    getUnits().catch(() => []),
  ]);

  if (productLookupError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Card>
          <CardContent className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-danger"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h1 className="text-xl font-bold text-text">
                  {productLookupError === 'forbidden'
                    ? tForm('forbiddenHeading')
                    : tForm('notFoundHeading')}
                </h1>
                <p className="text-sm text-text-muted">
                  {productLookupError === 'forbidden'
                    ? tForm('forbiddenBody')
                    : tForm('notFoundBody')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/vendor/products"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-surface-2 px-4 text-sm font-semibold text-text hover:border-primary hover:text-primary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{tForm('backToProducts')}</span>
              </Link>
              {productLookupError === 'forbidden' ? (
                <Link
                  href="/vendor/documents"
                  className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
                >
                  {tForm('goDocumentsLink')}
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tForm('editTitle')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tForm('editSubtitle')}</p>
      </div>

      <VendorProductForm
        mode="edit"
        categories={categories}
        units={units}
        isVerified={profile.verificationStatus === 'VERIFIED'}
        initialProduct={product!}
      />
    </div>
  );
}
