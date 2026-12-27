import { getTranslations } from 'next-intl/server';
import { getCategories, getUnits } from '@/lib/catalog';
import { getProfile } from '@/lib/farmer';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { VendorProductForm } from '@/components/vendor/product-form';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tForm = await getTranslations({
    locale,
    namespace: 'vendor.productForm',
  });
  return buildPageMetadata({
    locale,
    path: '/vendor/products/new',
    title: tForm('createMetaTitle'),
    description: tForm('createMetaDescription'),
  });
}

export default async function NewVendorProductPage() {
  await requireRole(['VENDOR'], '/vendor/products/new');

  const [profile, categories, units, tForm] = await Promise.all([
    getProfile(),
    getCategories().catch(() => []),
    getUnits().catch(() => []),
    getTranslations('vendor.productForm'),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tForm('createTitle')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tForm('createSubtitle')}</p>
      </div>

      <VendorProductForm
        mode="create"
        categories={categories}
        units={units}
        isVerified={profile.verificationStatus === 'VERIFIED'}
      />
    </div>
  );
}
