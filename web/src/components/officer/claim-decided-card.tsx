'use client';

import { useTranslations } from 'next-intl';
import { formatDate, type AppLocale } from '@/lib/formatters';
import type { SchemeApplicationItem } from '@/lib/types/officer';
import { Badge, Card, CardContent } from '@/components/ui';
import {
  claimStatusKey,
  claimStatusVariant,
} from '@/components/farmer/status-badges';

export function ClaimDecidedCard({
  claim,
  locale,
}: {
  claim: SchemeApplicationItem;
  locale: AppLocale;
}) {
  const tDetail = useTranslations('officer.claimDetail');
  const tStatus = useTranslations('farmer');

  return (
    <Card>
      <CardContent className="space-y-3 p-5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-text">
            {tDetail('decidedHeading')}
          </h2>
          <Badge variant={claimStatusVariant(claim.status)}>
            {tStatus(claimStatusKey(claim.status))}
          </Badge>
        </div>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-text-muted">
              {tDetail('decidedByLabel')}
            </dt>
            <dd className="font-semibold text-text">
              {claim.verifiedBy?.name || '—'}
              {claim.verifiedBy?.officerPost
                ? ` (${claim.verifiedBy.officerPost})`
                : ''}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">
              {tDetail('decidedAtLabel')}
            </dt>
            <dd className="font-semibold text-text">
              {claim.verifiedAt ? formatDate(claim.verifiedAt, locale) : '—'}
            </dd>
          </div>
          {claim.rejectionReason ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-text-muted">
                {tDetail('rejectionReasonLabel')}
              </dt>
              <dd className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-text">
                {claim.rejectionReason}
              </dd>
            </div>
          ) : null}
          {claim.remarks ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-text-muted">
                {tDetail('decidedRemarksLabel')}
              </dt>
              <dd className="rounded-md border border-border bg-surface-2 px-3 py-2 text-text">
                {claim.remarks}
              </dd>
            </div>
          ) : null}
        </dl>
      </CardContent>
    </Card>
  );
}
