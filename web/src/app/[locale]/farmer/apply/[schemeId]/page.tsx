import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getScheme } from '@/lib/catalog';
import { getNowMs, parsePositiveIntParam } from '@/lib/catalog-query';
import { evaluateClaimReadiness } from '@/lib/claim-readiness';
import { getMyClaims, getMyDocuments, getProfile } from '@/lib/farmer';
import {
  formatDeadline,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ApplyReadinessChecklist } from '@/components/farmer/apply-readiness-checklist';
import { ApplySchemeForm } from '@/components/farmer/apply-scheme-form';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; schemeId: string }>;
}) {
  const { locale, schemeId: rawId } = await params;
  const schemeId = parsePositiveIntParam(rawId);
  const scheme = schemeId ? await getScheme(schemeId).catch(() => null) : null;
  if (!scheme) {
    notFound();
  }
  const tApply = await getTranslations({ locale, namespace: 'farmer.apply' });
  return buildPageMetadata({
    locale,
    path: `/farmer/apply/${scheme.id}`,
    title: `${tApply('metaTitlePrefix')} | ${scheme.title}`,
    description: scheme.description.slice(0, 155) || tApply('subtitle'),
  });
}

export default async function ApplySchemePage({
  params,
}: {
  params: Promise<{ locale: string; schemeId: string }>;
}) {
  const { locale, schemeId: rawId } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const schemeId = parsePositiveIntParam(rawId);
  if (!schemeId) {
    notFound();
  }

  await requireRole(['FARMER'], `/farmer/apply/${schemeId}`);

  const [scheme, profile, documents, claims, tApply] = await Promise.all([
    getScheme(schemeId, { noStore: true }),
    getProfile(),
    getMyDocuments().catch(() => []),
    getMyClaims().catch(() => []),
    getTranslations('farmer.apply'),
  ]);

  if (!scheme) {
    notFound();
  }

  const readiness = evaluateClaimReadiness({
    profile,
    scheme,
    documents,
    claims,
    nowMs: getNowMs(),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <Link
          href={`/subsidies/${scheme.id}`}
          className="inline-flex min-h-[48px] items-center text-sm font-semibold text-primary hover:underline"
        >
          {tApply('backToScheme')}
        </Link>
        <h1 className="font-display text-2xl font-bold text-text sm:text-3xl">
          {scheme.title}
        </h1>
        <p className="text-sm text-text-muted">{tApply('subtitle')}</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              {formatLocaleNumber(scheme.subsidyPercentage, appLocale)}%
            </Badge>
            <span className="font-medium text-text">
              {scheme.municipality.name}
              {scheme.ward
                ? ` · ${tApply('wardLabel', {
                    ward: formatLocaleNumber(scheme.ward.wardNumber, appLocale),
                  })}`
                : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
            <span>
              {tApply('remainingQuota')}:{' '}
              <strong className="text-text">
                {formatLocaleNumber(scheme.remainingQuota, appLocale)}
              </strong>
            </span>
            <span>
              {tApply('maxGrant')}:{' '}
              <strong className="text-text">
                {formatMoney(scheme.maxAmount, appLocale)}
              </strong>
            </span>
            <span>
              {tApply('deadline')}:{' '}
              <strong className="text-text">
                {formatDeadline(scheme.deadline, appLocale)}
              </strong>
            </span>
          </div>
        </CardContent>
      </Card>

      <ApplyReadinessChecklist
        checks={readiness.checks}
        allPassed={readiness.allPassed}
      />

      {readiness.allPassed ? (
        <ApplySchemeForm
          scheme={scheme}
          initialDocuments={documents}
          allowedMaxUnits={readiness.allowedMaxUnits}
          defaultCitizenshipDocId={readiness.defaultCitizenshipDocId}
          defaultLandDocId={readiness.defaultLandDocId}
        />
      ) : null}
    </div>
  );
}
