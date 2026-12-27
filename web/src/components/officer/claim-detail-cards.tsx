'use client';

import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Info,
  Sprout,
  User,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CatalogScheme } from '@/lib/catalog';
import { documentFileProxyUrl } from '@/lib/farmer-client';
import {
  formatDate,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { OfficerScheme, SchemeApplicationItem } from '@/lib/types/officer';
import { Badge, Card, CardContent } from '@/components/ui';

export function ClaimFarmerAndSchemeCards({
  claim,
  schemeInfo,
  locale,
}: {
  claim: SchemeApplicationItem;
  schemeInfo: CatalogScheme | OfficerScheme | null;
  locale: AppLocale;
}) {
  const tDetail = useTranslations('officer.claimDetail');

  const wardLine = claim.farmer.ward
    ? tDetail('wardLine', {
        municipality: claim.farmer.ward.municipality.name,
        ward: formatLocaleNumber(claim.farmer.ward.wardNumber, locale),
      })
    : '—';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardContent className="space-y-3 p-5 text-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-text">
            <User className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{tDetail('farmerHeading')}</span>
          </h2>
          <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-text-muted">{tDetail('farmerName')}</dt>
              <dd className="font-semibold text-text">{claim.farmer.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">{tDetail('farmerPhone')}</dt>
              <dd className="font-semibold text-text">{claim.farmer.phone}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">
                {tDetail('citizenshipNumber')}
              </dt>
              <dd className="font-semibold text-text">
                {claim.farmer.citizenshipNumber || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">{tDetail('farmerWard')}</dt>
              <dd className="font-semibold text-text">{wardLine}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">{tDetail('landArea')}</dt>
              <dd className="font-semibold text-text">{claim.landArea}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">
                {tDetail('requestedUnits')}
              </dt>
              <dd className="font-semibold text-text">
                {formatLocaleNumber(claim.requestedUnits, locale)}{' '}
                {schemeInfo?.unit?.symbol ?? ''}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-5 text-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-text">
            <Sprout className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{tDetail('schemeHeading')}</span>
          </h2>
          {schemeInfo ? (
            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs text-text-muted">
                  {tDetail('schemeTitle')}
                </dt>
                <dd className="font-semibold text-text">{schemeInfo.title}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tDetail('subsidyRate')}
                </dt>
                <dd className="font-semibold text-text">
                  {formatLocaleNumber(schemeInfo.subsidyPercentage, locale)}%
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tDetail('maxGrant')}
                </dt>
                <dd className="font-semibold text-text">
                  {formatMoney(schemeInfo.maxAmount, locale)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tDetail('benchmarkPrice')}
                </dt>
                <dd className="font-semibold text-text">
                  {schemeInfo.standardPrice !== null
                    ? formatMoney(schemeInfo.standardPrice, locale)
                    : tDetail('noBenchmarkPrice')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tDetail('quotaLeft')}
                </dt>
                <dd className="font-semibold text-text">
                  {formatLocaleNumber(schemeInfo.remainingQuota, locale)} /{' '}
                  {formatLocaleNumber(schemeInfo.totalQuota, locale)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tDetail('perFarmerLimit')}
                </dt>
                <dd className="font-semibold text-text">
                  {formatLocaleNumber(schemeInfo.perFarmerLimit, locale)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tDetail('appliedOn')}
                </dt>
                <dd className="font-semibold text-text">
                  {formatDate(claim.appliedDate, locale)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-text-muted">{tDetail('schemeUnavailable')}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ClaimDocumentsCard({ claim }: { claim: SchemeApplicationItem }) {
  const tDetail = useTranslations('officer.claimDetail');

  const slots = [
    {
      key: 'citizenship',
      label: tDetail('citizenshipDocLabel'),
      docId: claim.citizenshipDocId,
      originalName: claim.citizenshipDoc,
    },
    {
      key: 'landCertificate',
      label: tDetail('landDocLabel'),
      docId: claim.landCertificateDocId,
      originalName: claim.landCertificateDoc,
    },
  ];

  const hasMissing =
    claim.citizenshipDocId === null || claim.landCertificateDocId === null;

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-text">
            <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{tDetail('documentsHeading')}</span>
          </h2>
          {hasMissing ? (
            <Badge variant="warning">{tDetail('missingDocBadge')}</Badge>
          ) : null}
        </div>

        <div
          role="note"
          className="flex items-start gap-2.5 rounded-md border border-info/30 bg-info-soft px-3.5 py-2.5 text-sm text-text"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
          <span>{tDetail('compareDocumentsNote')}</span>
        </div>

        {hasMissing ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-warning/45 bg-warning-soft px-3.5 py-2.5 text-sm text-text"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <span>{tDetail('missingDocBlockingNote')}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {slots.map((slot) => (
            <div
              key={slot.key}
              className="flex flex-col justify-between gap-3 rounded-md border border-border bg-surface-2 p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-text">{slot.label}</p>
                  {slot.docId === null ? (
                    <Badge variant="warning">{tDetail('missingSlotBadge')}</Badge>
                  ) : null}
                </div>
                <p className="break-words text-xs text-text-muted">
                  {slot.originalName || tDetail('noFileName')}
                </p>
              </div>

              {slot.docId !== null ? (
                <div>
                  <a
                    href={documentFileProxyUrl(slot.docId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-primary hover:border-primary"
                  >
                    <span>{tDetail('viewDocumentLink')}</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
