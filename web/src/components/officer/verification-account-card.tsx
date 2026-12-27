'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  XCircle,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { documentFileProxyUrl } from '@/lib/farmer-client';
import {
  formatDate,
  formatLocaleNumber,
  type AppLocale,
} from '@/lib/formatters';
import { checkRequiredAccountDocuments } from '@/lib/officer-normalizers';
import type { UserDocument, UserDocumentType } from '@/lib/types/farmer';
import type { PendingVerificationAccount } from '@/lib/types/officer';
import { Badge, Button, Card, CardContent } from '@/components/ui';

const REQUIRED_BY_ROLE: Record<'FARMER' | 'VENDOR', UserDocumentType[]> = {
  FARMER: ['CITIZENSHIP', 'LAND_CERTIFICATE'],
  VENDOR: ['BUSINESS_REGISTRATION'],
};

export interface VerificationAccountCardProps {
  account: PendingVerificationAccount;
  documents: UserDocument[];
  locale: AppLocale;
  onApprove: () => void;
  onReject: () => void;
}

export function VerificationAccountCard({
  account,
  documents,
  locale,
  onApprove,
  onReject,
}: VerificationAccountCardProps) {
  const tVerif = useTranslations('officer.verifications');
  const tDocTypes = useTranslations('farmer.docTypes');

  const docCheck = checkRequiredAccountDocuments(account.role, documents);
  const requiredTypes = REQUIRED_BY_ROLE[account.role];
  const presentTypes = new Set(documents.map((doc) => doc.type));

  const wardLine = account.ward
    ? tVerif('wardValue', {
        municipality: account.ward.municipality.name,
        ward: formatLocaleNumber(account.ward.wardNumber, locale),
      })
    : '—';

  const missingLabels = docCheck.missingTypes
    .map((docType) => tDocTypes(docType))
    .join(', ');

  return (
    <article aria-label={account.name}>
      <Card>
      <CardContent className="space-y-4 p-5 text-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-border pb-3 sm:flex-row sm:items-start">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-text">{account.name}</h2>
              <Badge variant={account.role === 'FARMER' ? 'info' : 'neutral'}>
                {tVerif(`roles.${account.role}`)}
              </Badge>
              {account.verificationNotes?.startsWith('Re-review:') ? (
                <Badge variant="warning">{tVerif('reReviewBadge')}</Badge>
              ) : null}
            </div>
            {account.verificationNotes?.startsWith('Re-review:') ? (
              <p className="text-xs font-medium text-warning">
                {account.verificationNotes}
              </p>
            ) : null}
            <p className="text-xs text-text-muted">
              {account.phone} · {wardLine} ·{' '}
              {tVerif('registeredAt', {
                date: formatDate(account.createdAt, locale),
              })}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!docCheck.complete}
              leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              onClick={onApprove}
            >
              {tVerif('approveButton')}
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              leftIcon={<XCircle className="h-4 w-4" aria-hidden="true" />}
              onClick={onReject}
            >
              {tVerif('rejectButton')}
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {account.role === 'FARMER' ? (
            <div>
              <dt className="text-xs text-text-muted">
                {tVerif('citizenshipLabel')}
              </dt>
              <dd className="font-semibold text-text">
                {account.citizenshipNumber || '—'}
              </dd>
            </div>
          ) : (
            <>
              <div>
                <dt className="text-xs text-text-muted">
                  {tVerif('businessNameLabel')}
                </dt>
                <dd className="font-semibold text-text">
                  {account.vendorProfile?.businessName || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tVerif('panLabel')}
                </dt>
                <dd className="font-semibold text-text">
                  {account.vendorProfile?.panNumber || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  {tVerif('shopAddressLabel')}
                </dt>
                <dd className="font-semibold text-text">
                  {account.vendorProfile?.shopAddress || '—'}
                </dd>
              </div>
            </>
          )}
        </dl>

        <div className="space-y-2 rounded-md border border-border bg-surface-2 p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
            {tVerif('checklistHeading')}
          </p>
          <ul className="flex flex-wrap gap-2">
            {requiredTypes.map((docType) => {
              const hasDoc = presentTypes.has(docType);
              return (
                <li key={docType}>
                  <Badge variant={hasDoc ? 'success' : 'warning'}>
                    {hasDoc ? '✓ ' : '! '}
                    {tDocTypes(docType)}
                  </Badge>
                </li>
              );
            })}
          </ul>

          {!docCheck.complete ? (
            <p className="flex items-start gap-2 text-xs font-medium text-warning">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                {tVerif('missingDocsApproveDisabled', {
                  missing: missingLabels,
                })}
              </span>
            </p>
          ) : null}

          {documents.length === 0 ? (
            <p className="text-xs text-text-muted">
              {tVerif('noDocumentsUploaded')}
            </p>
          ) : (
            <ul className="space-y-1.5 pt-1">
              {documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <FileText
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 break-words font-medium text-text">
                      {tDocTypes(doc.type)} — {doc.originalName}
                    </span>
                  </div>
                  <a
                    href={documentFileProxyUrl(doc.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-xs font-semibold text-primary hover:border-primary"
                  >
                    <span>{tVerif('viewDocLink')}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
      </Card>
    </article>
  );
}
