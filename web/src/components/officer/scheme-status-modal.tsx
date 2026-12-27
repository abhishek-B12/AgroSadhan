'use client';

import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { OfficerScheme, OfficerSchemeStatus } from '@/lib/types/officer';
import { Button, Modal } from '@/components/ui';

export interface SchemeStatusModalProps {
  open: boolean;
  scheme: OfficerScheme;
  targetStatus: OfficerSchemeStatus;
  submitting: boolean;
  apiError: string | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

function actionKey(
  currentStatus: OfficerSchemeStatus,
  targetStatus: OfficerSchemeStatus,
): 'close' | 'reopen' | 'publish' {
  if (targetStatus === 'CLOSED') {
    return 'close';
  }
  if (currentStatus === 'CLOSED') {
    return 'reopen';
  }
  return 'publish';
}

export function SchemeStatusModal({
  open,
  scheme,
  targetStatus,
  submitting,
  apiError,
  onClose,
  onConfirm,
}: SchemeStatusModalProps) {
  const tModal = useTranslations('officer.schemes.statusModal');
  const tCommon = useTranslations('common');

  const kind = actionKey(scheme.status, targetStatus);

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={tModal(`${kind}Title`)}
      description={tModal(`${kind}Description`, { title: scheme.title })}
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
          <Button
            type="button"
            variant={kind === 'close' ? 'danger' : 'primary'}
            loading={submitting}
            disabled={submitting}
            onClick={() => void onConfirm()}
          >
            {tModal(`${kind}Confirm`)}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p className="rounded-md border border-border bg-surface-2 px-3.5 py-2.5 text-text-muted">
          {tModal(`${kind}PublicEffect`)}
        </p>
        {apiError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-3 py-2.5 text-text"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <span>{apiError}</span>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
