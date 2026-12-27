'use client';

import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { createReasonSchema } from '@/lib/validation/officer';
import { Button, Field, Modal, Textarea } from '@/components/ui';
import { LazyHoldButton } from '@/components/ui/lazy-actions';

export interface ClaimReviewModalProps {
  open: boolean;
  mode: 'approve' | 'reject';
  farmerName: string;
  schemeTitle: string;
  requestedUnits: number;
  unitSymbol: string;
  locale: AppLocale;
  initialRemarks: string;
  submitting: boolean;
  apiError: string | null;
  onClose: () => void;
  onConfirm: (data: { remarks?: string; rejectionReason?: string }) => Promise<void>;
}

export function ClaimReviewModal({
  open,
  mode,
  farmerName,
  schemeTitle,
  requestedUnits,
  unitSymbol,
  locale,
  initialRemarks,
  submitting,
  apiError,
  onClose,
  onConfirm,
}: ClaimReviewModalProps) {
  const tModal = useTranslations('officer.claimDetail.modal');
  const tCommon = useTranslations('common');

  const [prevOpen, setPrevOpen] = useState(open);
  const [prevMode, setPrevMode] = useState(mode);
  const [remarks, setRemarks] = useState(initialRemarks);
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  if (open !== prevOpen || mode !== prevMode) {
    setPrevOpen(open);
    setPrevMode(mode);
    if (open) {
      setRemarks(initialRemarks);
      setReason('');
      setFieldError(null);
    }
  }

  const handleConfirm = async () => {
    setFieldError(null);
    if (mode === 'reject') {
      const schema = createReasonSchema(3, 500, tModal('reasonValidation'));
      const parsed = schema.safeParse({ reason });
      if (!parsed.success) {
        setFieldError(
          parsed.error.issues[0]?.message || tModal('reasonValidation'),
        );
        return;
      }
      await onConfirm({
        rejectionReason: parsed.data.reason,
        remarks: remarks.trim() || undefined,
      });
      return;
    }

    await onConfirm({
      remarks: remarks.trim() || undefined,
    });
  };

  const formattedUnits = formatLocaleNumber(requestedUnits, locale);
  const rejectReasonValid = mode !== 'reject' || reason.trim().length >= 3;

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={mode === 'approve' ? tModal('approveTitle') : tModal('rejectTitle')}
      description={
        mode === 'approve'
          ? tModal('approveConsequence', {
              farmer: farmerName,
              units: formattedUnits,
              unit: unitSymbol,
            })
          : tModal('rejectConsequence', {
              farmer: farmerName,
              units: formattedUnits,
              unit: unitSymbol,
            })
      }
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={onClose}
          >
            {tCommon('cancel')}
          </Button>
          <LazyHoldButton
            label={
              mode === 'approve'
                ? tModal('confirmApproveButton')
                : tModal('confirmRejectButton')
            }
            variant={mode === 'approve' ? 'primary' : 'danger'}
            disabled={submitting || !rejectReasonValid}
            resetKey={`${mode}-${open ? '1' : '0'}-${apiError ?? ''}`}
            onConfirm={() => void handleConfirm()}
          />
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-md border border-border bg-surface-2 px-3.5 py-2.5 text-sm">
          <p className="font-semibold text-text">{schemeTitle}</p>
          <p className="text-xs text-text-muted">
            {tModal('summaryLine', {
              farmer: farmerName,
              units: formattedUnits,
              unit: unitSymbol,
            })}
          </p>
        </div>

        {apiError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-3 py-2.5 text-sm text-text"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <span>{apiError}</span>
          </div>
        ) : null}

        {mode === 'reject' ? (
          <Field
            id="claim-reject-reason"
            label={tModal('rejectReasonLabel')}
            hint={tModal('rejectReasonHint')}
            required
            error={fieldError ?? undefined}
          >
            <Textarea
              id="claim-reject-reason"
              rows={3}
              maxLength={500}
              disabled={submitting}
              hasError={Boolean(fieldError)}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder={tModal('rejectReasonPlaceholder')}
            />
          </Field>
        ) : (
          <Field
            id="claim-approve-remarks"
            label={tModal('approveRemarksLabel')}
            hint={tModal('approveRemarksHint')}
          >
            <Textarea
              id="claim-approve-remarks"
              rows={2}
              maxLength={500}
              disabled={submitting}
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder={tModal('approveRemarksPlaceholder')}
            />
          </Field>
        )}
      </div>
    </Modal>
  );
}
