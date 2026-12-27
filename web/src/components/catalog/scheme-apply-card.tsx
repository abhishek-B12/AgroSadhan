import { AlertCircle, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { CatalogScheme } from '@/lib/catalog';
import { daysLeft, type AppLocale } from '@/lib/formatters';
import type { SessionUser } from '@/lib/types/session';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export async function SchemeApplyCard({
  scheme,
  viewer,
  locale,
}: {
  scheme: CatalogScheme;
  viewer: SessionUser | null;
  locale: AppLocale;
}) {
  const tSchemes = await getTranslations('catalog.schemes');
  const remainingDays = daysLeft(scheme.deadline);

  let unavailableReason: string | null = null;
  if (scheme.status === 'CLOSED') {
    unavailableReason = tSchemes('reasonClosed');
  } else if (scheme.status === 'DRAFT') {
    unavailableReason = tSchemes('reasonDraft');
  } else if (remainingDays !== null && remainingDays < 0) {
    unavailableReason = tSchemes('reasonExpired');
  } else if (scheme.remainingQuota <= 0) {
    unavailableReason = tSchemes('reasonExhausted');
  }

  const applyPath = `/farmer/apply/${scheme.id}`;
  const loginHref = `/login?next=${encodeURIComponent(`/${locale}${applyPath}`)}`;

  const viewerMunicipality =
    viewer?.ward?.municipality ?? viewer?.municipality ?? null;
  const viewerWardId = viewer?.wardId ?? viewer?.ward?.id ?? null;

  const renderViewerAction = () => {
    if (unavailableReason) {
      return (
        <div className="space-y-3">
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-md border border-danger/35 bg-danger-soft px-3.5 py-3 text-sm text-text"
          >
            <Lock
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <p>{unavailableReason}</p>
          </div>
          <Button type="button" disabled className="w-full">
            {tSchemes('disabledApplyButton')}
          </Button>
        </div>
      );
    }

    if (!viewer) {
      return (
        <Link
          href={loginHref}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
        >
          <span>{tSchemes('loginToApply')}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      );
    }

    if (viewer.role !== 'FARMER') {
      return (
        <p className="rounded-md border border-border bg-surface-2 px-3.5 py-3 text-sm text-text-muted">
          {tSchemes('otherRoleNote')}
        </p>
      );
    }

    if (viewer.verificationStatus !== 'VERIFIED') {
      return (
        <div className="space-y-3">
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-md border border-warning/35 bg-warning-soft px-3.5 py-3 text-sm text-text"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <p>{tSchemes('unverifiedFarmerNote')}</p>
          </div>
          <Link
            href="/account"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md border border-border bg-surface-2 px-4 py-2 text-sm font-semibold text-text hover:border-primary hover:text-primary"
          >
            {tSchemes('profileLink')}
          </Link>
        </div>
      );
    }

    if (
      !viewerMunicipality ||
      viewerMunicipality.id !== scheme.municipalityId
    ) {
      const msg = viewerMunicipality?.name
        ? tSchemes('mismatchMunicipality', {
            viewer: viewerMunicipality.name,
            scheme: scheme.municipality.name,
          })
        : tSchemes('mismatchMunicipalityUnknown', {
            scheme: scheme.municipality.name,
          });
      return (
        <p className="rounded-md border border-warning/35 bg-warning-soft px-3.5 py-3 text-sm text-text">
          {msg}
        </p>
      );
    }

    if (scheme.ward && viewerWardId !== scheme.ward.id) {
      return (
        <p className="rounded-md border border-warning/35 bg-warning-soft px-3.5 py-3 text-sm text-text">
          {tSchemes('mismatchWard', {
            ward: scheme.ward.wardNumber,
            municipality: scheme.municipality.name,
          })}
        </p>
      );
    }

    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm font-medium text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{tSchemes('activeStatus')}</span>
        </p>
        <Link
          href={applyPath}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
        >
          <span>{tSchemes('applyButton')}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <h2 className="text-lg font-bold text-text">
          {tSchemes('applyCardTitle')}
        </h2>
        {renderViewerAction()}
      </CardContent>
    </Card>
  );
}
