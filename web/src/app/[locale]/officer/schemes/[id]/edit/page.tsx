import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';
import { getCategories, getUnits, getWards } from '@/lib/catalog';
import { parsePositiveIntParam, type RawSearchParams } from '@/lib/catalog-query';
import { apiFetch } from '@/lib/api-client';
import { getSessionCookieName } from '@/lib/env';
import { requireRole } from '@/lib/guards';
import { EditSchemeForm } from '@/components/officer/edit-scheme-form';

interface SchemeDetailResponse {
  id: number;
  title: string;
  description: string;
  municipalityId: number;
  wardId: number | null;
  categoryId: number;
  unitId: number;
  subsidyPercentage: string | number;
  maxAmount: string | number;
  standardPrice: string | number | null;
  totalQuota: number;
  remainingQuota: number;
  perFarmerLimit: number;
  deadline: string;
  _count?: { applications?: number };
}

export default async function OfficerEditSchemePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { id } = await params;
  const schemeId = parsePositiveIntParam(id);
  if (!schemeId) notFound();

  await requireRole(['OFFICER', 'ADMIN'], `/officer/schemes/${schemeId}/edit`);
  const resolvedSearch = await searchParams;
  const rawMun = Array.isArray(resolvedSearch.municipalityId)
    ? resolvedSearch.municipalityId[0]
    : resolvedSearch.municipalityId;
  const munParam = rawMun ? (parsePositiveIntParam(rawMun) ?? undefined) : undefined;

  const token = (await cookies()).get(getSessionCookieName())?.value;
  const [scheme, categories, units, t] = await Promise.all([
    apiFetch<SchemeDetailResponse>(`/subsidies/schemes/${schemeId}`, {
      token,
      cache: 'no-store',
    }).catch(() => null),
    getCategories().catch(() => []),
    getUnits().catch(() => []),
    getTranslations('officer.editScheme'),
  ]);

  if (!scheme) notFound();
  const wards = (await getWards(scheme.municipalityId).catch(() => [])) ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-text-muted">{t('subtitle')}</p>
      </div>
      <EditSchemeForm
        scheme={{
          id: scheme.id,
          title: scheme.title,
          description: scheme.description,
          deadline: scheme.deadline,
          perFarmerLimit: Number(scheme.perFarmerLimit),
          totalQuota: Number(scheme.totalQuota),
          remainingQuota: Number(scheme.remainingQuota),
          subsidyPercentage: Number(scheme.subsidyPercentage),
          maxAmount: Number(scheme.maxAmount),
          standardPrice: scheme.standardPrice !== null ? Number(scheme.standardPrice) : null,
          wardId: scheme.wardId,
          categoryId: scheme.categoryId,
          unitId: scheme.unitId,
          applicationsCount: Number(scheme._count?.applications ?? 0),
        }}
        categories={categories}
        units={units}
        wards={wards}
        municipalityParam={munParam}
      />
    </div>
  );
}
