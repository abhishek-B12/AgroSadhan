import {
  CheckCircle2,
  ClipboardList,
  FileText,
  ShieldAlert,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import {
  formatDate,
  formatLocaleNumber,
  type AppLocale,
} from '@/lib/formatters';
import type { FarmerClaim, UserDocument } from '@/lib/types/farmer';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Odometer } from '@/components/ui/odometer';
import { claimStatusKey, claimStatusVariant } from './status-badges';

export async function FarmerOverviewBottomGrid({
  documents,
  claims,
  locale,
}: {
  documents: UserDocument[];
  claims: FarmerClaim[];
  locale: AppLocale;
}) {
  const [tFarmer, tOverview, tCommon] = await Promise.all([
    getTranslations('farmer'),
    getTranslations('farmer.overview'),
    getTranslations('common'),
  ]);

  const citizenshipDoc = documents.find((d) => d.type === 'CITIZENSHIP');
  const landDoc = documents.find((d) => d.type === 'LAND_CERTIFICATE');

  const pendingCount = claims.filter((c) => c.status === 'PENDING').length;
  const approvedCount = claims.filter((c) => c.status === 'APPROVED').length;
  const rejectedCount = claims.filter((c) => c.status === 'REJECTED').length;
  const latestClaims = claims.slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-1 lg:grid-cols-12">
      <Card className="min-w-0 lg:col-span-5">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>{tOverview('documentsChecklistHeading')}</span>
            </h2>
            <Link
              href="/farmer/documents"
              className="inline-flex min-h-[48px] items-center text-sm font-semibold text-primary hover:underline"
            >
              {tOverview('manageDocumentsLink')}
            </Link>
          </div>

          <ul className="space-y-3">
            {[
              {
                key: 'CITIZENSHIP',
                label: tFarmer('docTypes.CITIZENSHIP'),
                doc: citizenshipDoc,
              },
              {
                key: 'LAND_CERTIFICATE',
                label: tFarmer('docTypes.LAND_CERTIFICATE'),
                doc: landDoc,
              },
            ].map((row) => (
              <li
                key={row.key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-2 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {row.doc ? (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-success"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldAlert
                      className="h-5 w-5 shrink-0 text-warning"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text">
                      {row.label}
                    </p>
                    <p className="break-all text-xs text-text-muted">
                      {row.doc
                        ? row.doc.originalName
                        : tOverview('docMissingHint')}
                    </p>
                  </div>
                </div>

                <Badge variant={row.doc ? 'success' : 'warning'}>
                  {row.doc
                    ? tOverview('docUploadedBadge')
                    : tOverview('docMissingBadge')}
                </Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card className="min-w-0 lg:col-span-7">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <ClipboardList
                className="h-5 w-5 text-primary"
                aria-hidden="true"
              />
              <span>{tOverview('claimsHeading')}</span>
            </h2>
            <Link
              href="/farmer/claims"
              className="inline-flex min-h-[48px] items-center text-sm font-semibold text-primary hover:underline"
            >
              {tOverview('viewAllClaimsLink')}
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              {
                label: tFarmer('claimPending'),
                count: pendingCount,
                tone: 'text-warning',
              },
              {
                label: tFarmer('claimApproved'),
                count: approvedCount,
                tone: 'text-success',
              },
              {
                label: tFarmer('claimRejected'),
                count: rejectedCount,
                tone: 'text-danger',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-md border border-border bg-surface-2 p-2.5"
              >
                <p className={`text-xl font-bold tabular-nums ${stat.tone}`}>
                  <Odometer value={stat.count} locale={locale} />
                </p>
                <p className="text-xs text-text-muted">{stat.label}</p>
              </div>
            ))}
          </div>

          {latestClaims.length === 0 ? (
            <p className="text-sm text-text-muted">
              {tOverview('noClaimsYet')}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {latestClaims.map((claim) => (
                <li
                  key={claim.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text">
                      {claim.scheme.title}
                    </p>
                    <p className="text-xs text-text-muted">
                      {formatLocaleNumber(claim.requestedUnits, locale)}{' '}
                      {claim.scheme.unit?.symbol ?? tCommon('unitsFallback')} ·{' '}
                      {formatDate(claim.appliedDate, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={claimStatusVariant(claim.status)}>
                      {tFarmer(claimStatusKey(claim.status))}
                    </Badge>
                    {claim.status === 'APPROVED' ? (
                      <Link
                        href={`/farmer/claims/${claim.id}/voucher`}
                        className="inline-flex min-h-[48px] items-center text-xs font-semibold text-primary hover:underline"
                      >
                        {tOverview('voucherShortLink')}
                      </Link>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
