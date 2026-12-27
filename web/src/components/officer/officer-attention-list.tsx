import { AlertTriangle, Clock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import {
  daysLeft,
  formatDeadline,
  formatLocaleNumber,
  type AppLocale,
} from '@/lib/formatters';
import type { OfficerScheme } from '@/lib/types/officer';
import { Badge, Card, CardContent, EmptyState } from '@/components/ui';

function withMunicipality(path: string, municipalityParam?: number): string {
  if (!municipalityParam) {
    return path;
  }
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}municipalityId=${municipalityParam}`;
}

export async function OfficerAttentionList({
  schemes,
  locale,
  municipalityParam,
}: {
  schemes: OfficerScheme[];
  locale: AppLocale;
  municipalityParam?: number;
}) {
  const tOverview = await getTranslations('officer.overview');

  const attentionItems = schemes
    .map((scheme) => {
      const remainingDays = daysLeft(scheme.deadline);
      const expiringSoon =
        scheme.status === 'ACTIVE' &&
        remainingDays !== null &&
        remainingDays >= 0 &&
        remainingDays < 7;
      const lowQuota =
        scheme.status === 'ACTIVE' &&
        scheme.totalQuota > 0 &&
        scheme.remainingQuota / scheme.totalQuota < 0.1;
      const hasPending = scheme.pendingClaimsCount > 0;

      if (!expiringSoon && !lowQuota && !hasPending) {
        return null;
      }

      return {
        scheme,
        remainingDays,
        expiringSoon,
        lowQuota,
        hasPending,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <section aria-labelledby="officer-attention-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="officer-attention-heading"
          className="flex items-center gap-2 text-lg font-bold text-text"
        >
          <AlertTriangle
            className="h-5 w-5 text-warning"
            aria-hidden="true"
          />
          <span>{tOverview('attentionHeading')}</span>
        </h2>
        <Link
          href={withMunicipality('/officer/schemes/new', municipalityParam)}
          className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
        >
          {tOverview('createSchemeAction')}
        </Link>
      </div>

      {attentionItems.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title={tOverview('attentionEmptyTitle')}
          description={tOverview('attentionEmptyDescription')}
        />
      ) : (
        <ul className="space-y-3">
          {attentionItems.map(
            ({ scheme, remainingDays, expiringSoon, lowQuota, hasPending }) => (
              <li key={scheme.id}>
                <Card>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <p className="font-bold text-text">{scheme.title}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {expiringSoon ? (
                          <Badge variant="warning">
                            {tOverview('badgeExpiringSoon', {
                              days: formatLocaleNumber(
                                remainingDays ?? 0,
                                locale,
                              ),
                            })}
                          </Badge>
                        ) : null}
                        {lowQuota ? (
                          <Badge variant="danger">
                            {tOverview('badgeLowQuota', {
                              remaining: formatLocaleNumber(
                                scheme.remainingQuota,
                                locale,
                              ),
                              total: formatLocaleNumber(
                                scheme.totalQuota,
                                locale,
                              ),
                            })}
                          </Badge>
                        ) : null}
                        {hasPending ? (
                          <Badge variant="info">
                            {tOverview('badgePendingClaims', {
                              count: formatLocaleNumber(
                                scheme.pendingClaimsCount,
                                locale,
                              ),
                            })}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-text-muted">
                        {tOverview('attentionDeadlineLine', {
                          date: formatDeadline(scheme.deadline, locale),
                          remaining: formatLocaleNumber(
                            scheme.remainingQuota,
                            locale,
                          ),
                          total: formatLocaleNumber(scheme.totalQuota, locale),
                        })}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {hasPending ? (
                        <Link
                          href={withMunicipality(
                            `/officer/claims?schemeId=${scheme.id}&status=pending`,
                            municipalityParam,
                          )}
                          className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
                        >
                          {tOverview('reviewClaimsButton')}
                        </Link>
                      ) : null}
                      <Link
                        href={withMunicipality(
                          '/officer/schemes',
                          municipalityParam,
                        )}
                        className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-text hover:bg-surface-2"
                      >
                        {tOverview('viewSchemeButton')}
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
