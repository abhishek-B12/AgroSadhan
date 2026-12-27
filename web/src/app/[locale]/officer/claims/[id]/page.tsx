import { AlertCircle, ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getScheme } from '@/lib/catalog';
import {
  parsePositiveIntParam,
  type RawSearchParams,
} from '@/lib/catalog-query';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import {
  getOfficerClaims,
  getOfficerSchemes,
  getSchemeApplications,
} from '@/lib/officer';
import { ClaimDetailView } from '@/components/officer/claim-detail-view';
import { OfficerPhoneBlockedNotice } from '@/components/officer/officer-phone-blocked';

function readParam(val: string | string[] | undefined): string {
  return (Array.isArray(val) ? val[0] : val) ?? '';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const tDetail = await getTranslations({
    locale,
    namespace: 'officer.claimDetail',
  });
  return buildPageMetadata({
    locale,
    path: `/officer/claims/${id}`,
    title: tDetail('metaTitle'),
    description: tDetail('metaDescription'),
  });
}

async function resolveSchemeIdFallback(
  claimId: number,
  municipalityId?: number,
): Promise<{
  schemeId: number | null;
  phoneBlocked?: string;
  forbidden?: string;
}> {
  let page = 1;
  while (page <= 5) {
    const res = await getOfficerClaims({ municipalityId, page, limit: 50 });
    if (res.kind === 'phone_unverified') {
      return { schemeId: null, phoneBlocked: res.message };
    }
    if (res.kind === 'forbidden') {
      return { schemeId: null, forbidden: res.message };
    }
    if (res.kind !== 'ok') {
      return { schemeId: null };
    }
    const found = res.data.items.find((item) => item.id === claimId);
    if (found) {
      return { schemeId: found.schemeId };
    }
    if (page >= res.data.pagination.totalPages || res.data.items.length === 0) {
      break;
    }
    page += 1;
  }
  return { schemeId: null };
}

export default async function OfficerClaimDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale, id } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const claimId = parsePositiveIntParam(id);

  const [session, resolvedSearch, tDetail] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], `/officer/claims/${id}`),
    searchParams,
    getTranslations('officer.claimDetail'),
  ]);

  const rawScheme = readParam(resolvedSearch.schemeId);
  const querySchemeId = rawScheme
    ? (parsePositiveIntParam(rawScheme) ?? undefined)
    : undefined;
  const rawMun = readParam(resolvedSearch.municipalityId);
  const munParam =
    session.role === 'ADMIN' && rawMun
      ? (parsePositiveIntParam(rawMun) ?? undefined)
      : undefined;

  const queueHref = munParam
    ? `/officer/claims?municipalityId=${munParam}`
    : '/officer/claims';

  if (!claimId) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
          <span>{tDetail('notFoundMessage')}</span>
        </div>
        <Link
          href={queueHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{tDetail('backToQueue')}</span>
        </Link>
      </div>
    );
  }

  let targetSchemeId = querySchemeId ?? null;
  if (!targetSchemeId) {
    const fallback = await resolveSchemeIdFallback(claimId, munParam);
    if (fallback.phoneBlocked) {
      return (
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <OfficerPhoneBlockedNotice apiMessage={fallback.phoneBlocked} />
        </div>
      );
    }
    if (fallback.forbidden) {
      return (
        <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
            <span>{fallback.forbidden}</span>
          </div>
          <Link href={queueHref} className="text-sm font-semibold text-primary">
            {tDetail('backToQueue')}
          </Link>
        </div>
      );
    }
    targetSchemeId = fallback.schemeId;
  }

  if (!targetSchemeId) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
          <span>{tDetail('notFoundMessage')}</span>
        </div>
        <Link
          href={queueHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{tDetail('backToQueue')}</span>
        </Link>
      </div>
    );
  }

  const [appsRes, publicScheme, officerSchemesRes] = await Promise.all([
    getSchemeApplications(targetSchemeId),
    getScheme(targetSchemeId, { noStore: true }).catch(() => null),
    getOfficerSchemes({ municipalityId: munParam, page: 1, limit: 50 }).catch(
      () => null,
    ),
  ]);

  if (appsRes.kind === 'phone_unverified') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <OfficerPhoneBlockedNotice apiMessage={appsRes.message} />
      </div>
    );
  }

  if (appsRes.kind === 'forbidden' || appsRes.kind === 'not_found') {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
          <span>
            {appsRes.kind === 'forbidden'
              ? appsRes.message
              : tDetail('notFoundMessage')}
          </span>
        </div>
        <Link
          href={queueHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{tDetail('backToQueue')}</span>
        </Link>
      </div>
    );
  }

  if (appsRes.kind !== 'ok') {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
          <span>{appsRes.message}</span>
        </div>
        <Link href={queueHref} className="text-sm font-semibold text-primary">
          {tDetail('backToQueue')}
        </Link>
      </div>
    );
  }

  const claim = appsRes.data.find((item) => item.id === claimId);
  if (!claim) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
          <span>{tDetail('notFoundMessage')}</span>
        </div>
        <Link
          href={queueHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{tDetail('backToQueue')}</span>
        </Link>
      </div>
    );
  }

  const officerMatchedScheme =
    officerSchemesRes?.kind === 'ok'
      ? (officerSchemesRes.data.items.find((s) => s.id === targetSchemeId) ??
        null)
      : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <ClaimDetailView
        initialClaim={claim}
        schemeInfo={publicScheme ?? officerMatchedScheme}
        locale={appLocale}
        municipalityParam={munParam}
        reviewerName={session.name}
        reviewerPost={session.officerPost}
      />
    </div>
  );
}
