'use client';

import { ArrowLeft, Ticket } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import type { CatalogScheme } from '@/lib/catalog';
import type { AppLocale } from '@/lib/formatters';
import {
  isPhoneNotVerifiedError,
  reviewApplication,
} from '@/lib/officer-client';
import { buildVoucherCode } from '@/lib/officer-normalizers';
import type { OfficerScheme, SchemeApplicationItem } from '@/lib/types/officer';
import { Badge, useToast } from '@/components/ui';
import {
  claimStatusKey,
  claimStatusVariant,
} from '@/components/farmer/status-badges';
import { ClaimDecidedCard } from './claim-decided-card';
import { ClaimDecisionCard } from './claim-decision-card';
import {
  ClaimDocumentsCard,
  ClaimFarmerAndSchemeCards,
} from './claim-detail-cards';
import { ClaimReviewModal } from './claim-review-modal';
import { OfficerPhoneBlockedNotice } from './officer-phone-blocked';

export interface ClaimDetailViewProps {
  initialClaim: SchemeApplicationItem;
  schemeInfo: CatalogScheme | OfficerScheme | null;
  locale: AppLocale;
  municipalityParam?: number;
  reviewerName: string;
  reviewerPost?: string | null;
}

export function ClaimDetailView({
  initialClaim,
  schemeInfo,
  locale,
  municipalityParam,
  reviewerName,
  reviewerPost,
}: ClaimDetailViewProps) {
  const tDetail = useTranslations('officer.claimDetail');
  const tStatus = useTranslations('farmer');
  const { toast } = useToast();
  const router = useRouter();

  const [claim, setClaim] = useState<SchemeApplicationItem>(initialClaim);
  const [inlineRemarks, setInlineRemarks] = useState('');
  const [checkName, setCheckName] = useState(false);
  const [checkNumber, setCheckNumber] = useState(false);
  const [checkLand, setCheckLand] = useState(false);
  const [modalMode, setModalMode] = useState<'approve' | 'reject' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [phoneBlockedMsg, setPhoneBlockedMsg] = useState<string | null>(null);

  if (phoneBlockedMsg) {
    return <OfficerPhoneBlockedNotice apiMessage={phoneBlockedMsg} />;
  }

  const queueHref = municipalityParam
    ? `/officer/claims?municipalityId=${municipalityParam}`
    : '/officer/claims';

  const hasMissingDoc =
    claim.citizenshipDocId === null || claim.landCertificateDocId === null;
  const voucherCode =
    claim.status === 'APPROVED'
      ? buildVoucherCode(claim.id, claim.appliedDate)
      : null;

  const voucherHref = voucherCode
    ? municipalityParam
      ? `/officer/vouchers?code=${voucherCode}&municipalityId=${municipalityParam}`
      : `/officer/vouchers?code=${voucherCode}`
    : null;

  const handleConfirmDecision = async (data: {
    remarks?: string;
    rejectionReason?: string;
  }) => {
    if (!modalMode) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const updated = await reviewApplication(claim.id, {
        status: modalMode === 'approve' ? 'APPROVED' : 'REJECTED',
        remarks: data.remarks,
        rejectionReason: data.rejectionReason,
      });
      setClaim((prev) => ({
        ...prev,
        ...updated,
        verifiedBy: updated.verifiedBy ?? {
          id: updated.verifiedById ?? 0,
          name: reviewerName,
          officerPost: reviewerPost ?? null,
        },
      }));
      setModalMode(null);
      toast({
        variant: 'success',
        title:
          modalMode === 'approve'
            ? tDetail('approveSuccess')
            : tDetail('rejectSuccess'),
      });
      router.refresh();
    } catch (error) {
      if (isPhoneNotVerifiedError(error)) {
        setModalMode(null);
        setPhoneBlockedMsg((error as ApiError).message);
        return;
      }
      const msg =
        error instanceof ApiError ? error.message : tDetail('reviewError');
      setModalError(msg);
      toast({ variant: 'danger', title: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href={queueHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{tDetail('backToQueue')}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            {tDetail('title', { id: claim.id })}
          </h1>
          <Badge variant={claimStatusVariant(claim.status)}>
            {tStatus(claimStatusKey(claim.status))}
          </Badge>
        </div>
      </div>

      {voucherCode && voucherHref ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/40 bg-success-soft p-4 text-sm text-text"
        >
          <div className="flex items-center gap-2.5">
            <Ticket className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="font-semibold text-text">
                {tDetail('voucherIssuedLabel')}
              </p>
              <p className="font-mono text-base font-extrabold text-primary">
                {voucherCode}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={voucherHref}
              className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-primary hover:border-primary"
            >
              {tDetail('openVoucherLink')}
            </Link>
            <Link
              href={queueHref}
              className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
            >
              {tDetail('returnQueueLink')}
            </Link>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-6">
          <ClaimFarmerAndSchemeCards
            claim={claim}
            schemeInfo={schemeInfo}
            locale={locale}
          />
        </div>

        <div className="space-y-6">
          <ClaimDocumentsCard claim={claim} />

          {claim.status === 'PENDING' ? (
            <ClaimDecisionCard
              hasMissingDoc={hasMissingDoc}
              checkName={checkName}
              checkNumber={checkNumber}
              checkLand={checkLand}
              inlineRemarks={inlineRemarks}
              onToggleName={setCheckName}
              onToggleNumber={setCheckNumber}
              onToggleLand={setCheckLand}
              onRemarksChange={setInlineRemarks}
              onApprove={() => {
                setModalError(null);
                setModalMode('approve');
              }}
              onReject={() => {
                setModalError(null);
                setModalMode('reject');
              }}
            />
          ) : (
            <ClaimDecidedCard claim={claim} locale={locale} />
          )}
        </div>
      </div>

      {modalMode ? (
        <ClaimReviewModal
          open
          mode={modalMode}
          farmerName={claim.farmer.name}
          schemeTitle={schemeInfo?.title ?? ''}
          requestedUnits={claim.requestedUnits}
          unitSymbol={schemeInfo?.unit?.symbol ?? ''}
          locale={locale}
          initialRemarks={inlineRemarks}
          submitting={submitting}
          apiError={modalError}
          onClose={() => setModalMode(null)}
          onConfirm={handleConfirmDecision}
        />
      ) : null}
    </div>
  );
}
