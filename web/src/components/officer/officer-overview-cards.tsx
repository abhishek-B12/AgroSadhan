import { getTranslations } from 'next-intl/server';
import { TotalsStrip } from '@/components/ui/totals-strip';
import { type AppLocale } from '@/lib/formatters';
import type {
  OfficerDashboardStats,
  OfficerScheme,
} from '@/lib/types/officer';
import { OfficerAttentionList } from './officer-attention-list';

export interface OfficerOverviewSectionsProps {
  stats: OfficerDashboardStats;
  schemes: OfficerScheme[];
  locale: AppLocale;
  municipalityParam?: number;
}

function withMunicipality(path: string, municipalityParam?: number): string {
  if (!municipalityParam) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}municipalityId=${municipalityParam}`;
}

export async function OfficerOverviewSections({
  stats,
  schemes,
  locale,
  municipalityParam,
}: OfficerOverviewSectionsProps) {
  const tOverview = await getTranslations('officer.overview');

  const quotaPct =
    stats.totalQuotaOfActiveSchemes > 0
      ? Math.min(
          100,
          Math.round(
            (stats.remainingQuotaOfActiveSchemes /
              stats.totalQuotaOfActiveSchemes) *
              100,
          ),
        )
      : 0;

  return (
    <div className="space-y-6">
      <TotalsStrip
        ariaLabel={tOverview('kpiHeading')}
        locale={locale}
        items={[
          {
            label: tOverview('activeSchemesLabel'),
            value: stats.activeSchemes,
            href: withMunicipality('/officer/schemes', municipalityParam),
          },
          {
            label: tOverview('pendingClaimsLabel'),
            value: stats.pendingClaims,
            tone: stats.pendingClaims > 0 ? 'warning' : 'default',
            href: withMunicipality('/officer/claims?status=pending', municipalityParam),
          },
          {
            label: tOverview('approvedClaimsLabel'),
            value: stats.approvedClaims,
            tone: 'success',
            href: withMunicipality('/officer/claims?status=approved', municipalityParam),
          },
          {
            label: tOverview('rejectedClaimsLabel'),
            value: stats.rejectedClaims,
            tone: stats.rejectedClaims > 0 ? 'danger' : 'default',
            href: withMunicipality('/officer/claims?status=rejected', municipalityParam),
          },
          {
            label: tOverview('pendingVerificationsLabel'),
            value: stats.pendingVerifications,
            tone: stats.pendingVerifications > 0 ? 'warning' : 'default',
            href: withMunicipality('/officer/verifications', municipalityParam),
          },
          {
            label: tOverview('quotaPoolLabel'),
            value: quotaPct,
            suffix: '%',
            href: withMunicipality('/officer/schemes', municipalityParam),
          },
        ]}
      />

      <OfficerAttentionList
        schemes={schemes}
        locale={locale}
        municipalityParam={municipalityParam}
      />
    </div>
  );
}
