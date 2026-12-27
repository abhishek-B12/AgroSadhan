import { Building2, CalendarClock, MapPin } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getScheme } from '@/lib/catalog';
import { parsePositiveIntParam } from '@/lib/catalog-query';
import {
  daysLeft,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import { buildPageMetadata } from '@/lib/metadata';
import { getSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { SchemeApplyCard } from '@/components/catalog/scheme-apply-card';
import { SchemeRulesAndDocs } from '@/components/catalog/scheme-rules-docs';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: rawId } = await params;
  const schemeId = parsePositiveIntParam(rawId);
  const tSchemes = await getTranslations({
    locale,
    namespace: 'catalog.schemes',
  });
  const scheme = schemeId ? await getScheme(schemeId).catch(() => null) : null;

  if (!scheme) {
    notFound();
  }

  return buildPageMetadata({
    locale,
    path: `/subsidies/${scheme.id}`,
    title: `${scheme.title} | AgroSadhan`,
    description:
      scheme.description.slice(0, 155) || tSchemes('metaDescription'),
  });
}

export default async function SchemeDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: rawId } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const schemeId = parsePositiveIntParam(rawId);
  if (!schemeId) {
    notFound();
  }

  const [scheme, session, tSchemes] = await Promise.all([
    getScheme(schemeId),
    getSession(),
    getTranslations('catalog.schemes'),
  ]);

  if (!scheme) {
    notFound();
  }

  const remainingDays = daysLeft(scheme.deadline);
  const isExpired = remainingDays !== null && remainingDays < 0;
  const isClosingSoon =
    scheme.status === 'ACTIVE' &&
    remainingDays !== null &&
    remainingDays >= 0 &&
    remainingDays < 7;

  const quotaPct =
    scheme.totalQuota > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round((scheme.remainingQuota / scheme.totalQuota) * 100),
          ),
        )
      : 0;

  const locationLine = scheme.ward
    ? `${scheme.municipality.name} · ${tSchemes('wardNumber', { ward: scheme.ward.wardNumber })}`
    : `${scheme.municipality.name} · ${tSchemes('wholeMunicipality')}`;

  const fullQuotaStr = tSchemes('quotaRemaining', {
    remaining: scheme.remainingQuota,
    total: scheme.totalQuota,
    symbol: scheme.unit.symbol,
  });
  const leadingDigits = formatLocaleNumber(scheme.remainingQuota, appLocale);
  const quotaSuffix = fullQuotaStr.startsWith(leadingDigits)
    ? fullQuotaStr.slice(leadingDigits.length)
    : ` / ${formatLocaleNumber(scheme.totalQuota, appLocale)} ${scheme.unit.symbol}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <nav
        aria-label={tSchemes('breadcrumbLabel')}
        className="text-sm text-text-muted"
      >
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center hover:text-primary"
            >
              {tSchemes('breadcrumbHome')}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              href="/subsidies"
              className="inline-flex min-h-[44px] items-center hover:text-primary"
            >
              {tSchemes('breadcrumbSubsidies')}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-semibold text-text">
            {scheme.title}
          </li>
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <article className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-2 px-6 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">{scheme.category.name}</Badge>
                <Badge variant="success">
                  {formatLocaleNumber(scheme.subsidyPercentage, appLocale)}%
                </Badge>
              </div>
              {scheme.status === 'CLOSED' ? (
                <Badge variant="danger">{tSchemes('closedStatus')}</Badge>
              ) : scheme.status === 'DRAFT' ? (
                <Badge variant="neutral">{tSchemes('draftStatus')}</Badge>
              ) : isExpired ? (
                <Badge variant="danger">{tSchemes('expiredTag')}</Badge>
              ) : isClosingSoon ? (
                <Badge variant="warning">{tSchemes('closingSoon')}</Badge>
              ) : (
                <Badge variant="success">{tSchemes('activeStatus')}</Badge>
              )}
            </div>

            <div className="space-y-4 p-6">
              <h1 className="font-display text-2xl font-bold leading-tight text-text sm:text-3xl">
                {scheme.title}
              </h1>

              <p className="flex items-center gap-2 text-sm font-medium text-text-muted">
                <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{locationLine}</span>
              </p>

              <p className="whitespace-pre-line text-sm leading-relaxed text-text sm:text-base">
                {scheme.description}
              </p>

              <dl className="grid grid-cols-1 divide-y divide-border rounded-md border border-border bg-surface-2/40 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                <div className="p-3.5 sm:border-b sm:border-border">
                  <dt className="text-xs text-text-muted">
                    {tSchemes('subsidyRate')}
                  </dt>
                  <dd className="text-base font-bold tabular-nums text-primary">
                    {formatLocaleNumber(scheme.subsidyPercentage, appLocale)}%
                  </dd>
                </div>
                <div className="p-3.5 sm:border-b sm:border-border">
                  <dt className="text-xs text-text-muted">
                    {tSchemes('maxGrant')}
                  </dt>
                  <dd className="text-base font-bold tabular-nums text-text">
                    {formatMoney(scheme.maxAmount, appLocale)}
                  </dd>
                </div>
                <div className="p-3.5 sm:border-b sm:border-border">
                  <dt className="text-xs text-text-muted">
                    {tSchemes('benchmarkPrice')}
                  </dt>
                  <dd className="text-sm font-semibold tabular-nums text-text">
                    {scheme.standardPrice !== null
                      ? formatMoney(scheme.standardPrice, appLocale)
                      : tSchemes('noBenchmarkPrice')}
                  </dd>
                </div>
                <div className="p-3.5 sm:border-b sm:border-border">
                  <dt className="text-xs text-text-muted">
                    {tSchemes('perFarmerLimit')}
                  </dt>
                  <dd className="text-sm font-semibold tabular-nums text-text">
                    {tSchemes('perFarmerUnits', {
                      limit: scheme.perFarmerLimit,
                      symbol: scheme.unit.name,
                    })}
                  </dd>
                </div>
                <div className="p-3.5">
                  <dt className="text-xs text-text-muted">
                    {tSchemes('fiscalYear')}
                  </dt>
                  <dd className="text-sm font-semibold tabular-nums text-text">
                    {scheme.fiscalYear}
                  </dd>
                </div>
                <div className="p-3.5">
                  <dt className="text-xs text-text-muted">
                    {tSchemes('deadlineLabel')}
                  </dt>
                  <dd className="flex items-center gap-1.5 text-sm font-semibold text-text">
                    <CalendarClock
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <BsDateDisplay value={scheme.deadline} locale={appLocale} inline />
                    {remainingDays !== null ? (
                      <span className="text-xs text-text-muted tabular-nums">
                        (
                        {remainingDays < 0
                          ? tSchemes('expiredTag')
                          : remainingDays === 0
                            ? tSchemes('closingToday')
                            : tSchemes('daysLeft', {
                                days: remainingDays,
                                display: formatLocaleNumber(remainingDays, appLocale),
                              })}
                        )
                      </span>
                    ) : null}
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-text-muted">
                    {tSchemes('quotaProgress')}
                  </span>
                  <span className="font-semibold tabular-nums text-text">
                    <span className="font-mono tabular-nums">
                      {formatLocaleNumber(scheme.remainingQuota, appLocale)}
                    </span>
                    {quotaSuffix}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={tSchemes('quotaProgress')}
                  aria-valuenow={scheme.remainingQuota}
                  aria-valuemin={0}
                  aria-valuemax={scheme.totalQuota}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2"
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>

              {scheme.officer ? (
                <p className="flex items-center gap-2 border-t border-border pt-3 text-xs text-text-muted">
                  <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {tSchemes('publishedBy')}: {scheme.officer.name}
                    {scheme.officer.officerPost
                      ? ` (${scheme.officer.officerPost})`
                      : ''}
                  </span>
                </p>
              ) : null}
            </div>
          </article>

          <SchemeRulesAndDocs scheme={scheme} />
        </div>

        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-20">
            <SchemeApplyCard scheme={scheme} viewer={session} locale={appLocale} />
          </div>
        </aside>
      </div>
    </div>
  );
}
