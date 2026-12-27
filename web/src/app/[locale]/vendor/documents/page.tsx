import { getTranslations } from 'next-intl/server';
import { getMyDocuments, getProfile } from '@/lib/farmer';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { DocumentsManager } from '@/components/documents/documents-manager';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tDocs = await getTranslations({
    locale,
    namespace: 'vendor.documents',
  });
  return buildPageMetadata({
    locale,
    path: '/vendor/documents',
    title: tDocs('metaTitle'),
    description: tDocs('metaDescription'),
  });
}

export default async function VendorDocumentsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  await requireRole(['VENDOR'], '/vendor/documents');

  const [profile, documents, tDocs] = await Promise.all([
    getProfile(),
    getMyDocuments().catch(() => []),
    getTranslations('vendor.documents'),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tDocs('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tDocs('subtitle')}</p>
      </div>

      <DocumentsManager
        role="VENDOR"
        initialDocuments={documents}
        locale={appLocale}
        isVerified={profile.verificationStatus === 'VERIFIED'}
      />
    </div>
  );
}
