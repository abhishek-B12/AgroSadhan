import { ArrowRight, CalendarClock, Info, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { CatalogSubsidyEstimate } from '@/lib/catalog';
import {
  formatDeadline,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { SessionUser } from '@/lib/types/session';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface SubsidyPanelProps {
  estimates: CatalogSubsidyEstimate[];
  viewer: SessionUser | null;
  viewerMunicipalityId?: number | null;
  locale: AppLocale;
}

export async function SubsidyPanel({
  estimates,
  viewer,
  viewerMunicipalityId,
  locale,
}: SubsidyPanelProps) {
  const tEst = await getTranslations('catalog.estimates');

  const sortedEstimates =
    viewer?.role === 'FARMER' && viewerMunicipalityId
      ? [...estimates].sort((a, b) => {
          const aMatch = a.municipalityId === viewerMunicipalityId ? 0 : 1;
          const bMatch = b.municipalityId === viewerMunicipalityId ? 0 : 1;
          return aMatch - bMatch;
        })
      : estimates;

  const isGuest = !viewer;
  const isFarmer = viewer?.role === 'FARMER';

  return (
    <section
      aria-labelledby="subsidy-estimates-heading"
      className="space-y-4 border-t border-border pt-6"
    >
      <div className="space-y-1">
        <h2
          id="subsidy-estimates-heading"
          className="text-xl font-bold text-text"
        >
          {tEst('heading')}
        </h2>
        <p className="text-sm text-text-muted">{tEst('subheading')}</p>
      </div>

      <div className="space-y-2">
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-md border border-info/30 bg-info-soft px-4 py-3 text-sm text-text"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-info"
            aria-hidden="true"
          />
          <p>{tEst('note')}</p>
        </div>

        {isGuest ? (
          <p className="rounded-md border border-border bg-surface-2 px-4 py-2.5 text-sm font-medium text-text">
            {tEst('guestNotice')}
          </p>
        ) : null}
      </div>

      {sortedEstimates.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface p-6 text-center text-sm font-medium text-text-muted">
          {tEst('emptyMessage')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sortedEstimates.map((item) => {
            const isMatchingMuni =
              isFarmer &&
              Boolean(viewerMunicipalityId) &&
              item.municipalityId === viewerMunicipalityId;

            const applyTarget = `/farmer/apply/${item.schemeId}`;
            const loginHref = `/login?next=${encodeURIComponent(`/${locale}${applyTarget}`)}`;

            return (
              <Card
                key={`${item.schemeId}-${item.wardNumber ?? 'all'}`}
                className="flex flex-col justify-between"
              >
                <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="success">
                        {formatLocaleNumber(item.subsidyPercentage, locale)}%
                      </Badge>
                      {isMatchingMuni ? (
                        <Badge variant="info">{tEst('yourMunicipality')}</Badge>
                      ) : null}
                    </div>

                    <h3 className="text-base font-bold text-text">
                      {item.title}
                    </h3>

                    <p className="flex items-center gap-1.5 text-sm text-text-muted">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {item.municipalityName} ·{' '}
                        {item.wardNumber !== null
                          ? tEst('wardLabel', { ward: item.wardNumber })
                          : tEst('wholeMunicipality')}
                      </span>
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs text-text-muted">
                          <span>{tEst('estimatedGrantLabel')}</span>
                          <Badge variant="neutral" className="text-xs">
                            {tEst('estimateTag')}
                          </Badge>
                        </p>
                        <p className="mt-0.5 text-base font-bold text-primary">
                          {formatMoney(item.estimatedGrant, locale)}
                        </p>
                      </div>

                      <div>
                        <p className="flex items-center gap-1.5 text-xs text-text-muted">
                          <span>{tEst('estimatedFarmerPriceLabel')}</span>
                          <Badge variant="neutral" className="text-xs">
                            {tEst('estimateTag')}
                          </Badge>
                        </p>
                        <p className="mt-0.5 text-base font-bold text-text">
                          {formatMoney(item.estimatedFarmerPrice, locale)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {tEst('deadlineLabel')}:{' '}
                          {formatDeadline(item.deadline, locale)}
                        </span>
                      </span>
                      <span>
                        {tEst('remainingQuotaLabel')}:{' '}
                        <strong className="text-text">
                          {formatLocaleNumber(item.remainingQuota, locale)}
                        </strong>
                      </span>
                    </div>

                    {isGuest ? (
                      <Link
                        href={loginHref}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
                      >
                        <span>{tEst('applyButton')}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    ) : isFarmer ? (
                      <Link
                        href={applyTarget}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
                      >
                        <span>{tEst('applyButton')}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
