import { getTranslations } from 'next-intl/server';
import type { RawSearchParams } from '@/lib/catalog-query';
import { getMyClaims } from '@/lib/farmer';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import type { ClaimStatus } from '@/lib/types/farmer';
import { ClaimsList } from '@/components/farmer/claims-list';

type ClaimFilterStatus = 'ALL' | ClaimStatus;

function parseClaimFilterStatus(raw: string | string[] | undefined): ClaimFilterStatus {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === 'PENDING' || value === 'APPROVED' || value === 'REJECTED') {
    return value;
  }
  return 'ALL';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tClaims = await getTranslations({
    locale,
    namespace: 'farmer.claims',
  });
  return buildPageMetadata({
    locale,
    path: '/farmer/claims',
    title: tClaims('metaTitle'),
    description: tClaims('metaDescription'),
  });
}

export default async function FarmerClaimsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  await requireRole(['FARMER'], '/farmer/claims');

  const [resolvedSearch, claims, tClaims] = await Promise.all([
    searchParams,
    getMyClaims().catch(() => []),
    getTranslations('farmer.claims'),
  ]);
  const initialStatus = parseClaimFilterStatus(resolvedSearch.status);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-text sm:text-3xl">
          {tClaims('title')}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{tClaims('subtitle')}</p>
      </div>

      <ClaimsList
        claims={claims}
        initialStatus={initialStatus}
        locale={appLocale}
      />
    </div>
  );
}
