'use client';

import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { createReasonSchema } from '@/lib/validation/officer';
import { Button, Field, Modal, Textarea } from '@/components/ui';
import { LazyHoldButton } from '@/components/ui/lazy-actions';

export interface VerificationReviewModalProps {
  open: boolean;
  mode: 'verify' | 'reject';
  accountName: string;
  accountRole: 'FARMER' | 'VENDOR';
  submitting: boolean;
  apiError: string | null;
  requireHoldOnVerify?: boolean;
  onClose: () => void;
  onConfirm: (notes?: string) => Promise<void>;
}

export function VerificationReviewModal({
  open,
  mode,
  accountName,
  accountRole,
  submitting,
  apiError,
  requireHoldOnVerify = false,
  onClose,
  onConfirm,
}: VerificationReviewModalProps) {
  const tModal = useTranslations('officer.verifications.modal');
  const tCommon = useTranslations('common');

  const [prevOpen, setPrevOpen] = useState(open);
  const [prevMode, setPrevMode] = useState(mode);
  const [notes, setNotes] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  if (open !== prevOpen || mode !== prevMode) {
    setPrevOpen(open);
    setPrevMode(mode);
    if (open) {
      setNotes('');
      setFieldError(null);
    }
  }

  const handleConfirm = async () => {
    setFieldError(null);
    if (mode === 'reject') {
      const schema = createReasonSchema(3, 500, tModal('notesValidation'));
      const parsed = schema.safeParse({ reason: notes });
      if (!parsed.success) {
        setFieldError(
          parsed.error.issues[0]?.message || tModal('notesValidation'),
        );
        return;
      }
      await onConfirm(parsed.data.reason);
      return;
    }

    await onConfirm(notes.trim() || undefined);
  };

  const rejectNotesValid = mode !== 'reject' || notes.trim().length >= 3;

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={mode === 'verify' ? tModal('verifyTitle') : tModal('rejectTitle')}
      description={
        mode === 'verify'
          ? tModal(`verifyConsequence.${accountRole}`, { name: accountName })
          : tModal(`rejectConsequence.${accountRole}`, { name: accountName })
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
          {mode === 'reject' || requireHoldOnVerify ? (
            <LazyHoldButton
              label={
                mode === 'reject'
                  ? tModal('confirmRejectButton')
                  : tModal('confirmVerifyButton')
              }
              variant={mode === 'reject' ? 'danger' : 'primary'}
              disabled={submitting || !rejectNotesValid}
              resetKey={`${mode}-${open ? '1' : '0'}-${apiError ?? ''}`}
              onConfirm={() => void handleConfirm()}
            />
          ) : (
            <Button
              type="button"
              variant="primary"
              loading={submitting}
              disabled={submitting}
              onClick={() => void handleConfirm()}
            >
              {tModal('confirmVerifyButton')}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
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

        <Field
          id="verification-review-notes"
          label={
            mode === 'reject'
              ? tModal('rejectNotesLabel')
              : tModal('verifyNotesLabel')
          }
          hint={
            mode === 'reject'
              ? tModal('rejectNotesHint')
              : tModal('verifyNotesHint')
          }
          required={mode === 'reject'}
          error={fieldError ?? undefined}
        >
          <Textarea
            id="verification-review-notes"
            rows={3}
            maxLength={500}
            disabled={submitting}
            hasError={Boolean(fieldError)}
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            placeholder={
              mode === 'reject'
                ? tModal('rejectNotesPlaceholder')
                : tModal('verifyNotesPlaceholder')
            }
          />
        </Field>
      </div>
    </Modal>
  );
}
