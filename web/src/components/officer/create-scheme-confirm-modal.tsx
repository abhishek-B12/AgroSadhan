'use client';

import { useTranslations } from 'next-intl';
import {
  formatDeadline,
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { CreateSchemePayload } from '@/lib/types/officer';
import { Button, Modal } from '@/components/ui';

export interface CreateSchemeConfirmModalProps {
  open: boolean;
  payload: CreateSchemePayload;
  municipalityName: string;
  wardLabel: string;
  categoryName: string;
  unitSymbol: string;
  locale: AppLocale;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function CreateSchemeConfirmModal({
  open,
  payload,
  municipalityName,
  wardLabel,
  categoryName,
  unitSymbol,
  locale,
  submitting,
  onClose,
  onConfirm,
}: CreateSchemeConfirmModalProps) {
  const tConfirm = useTranslations('officer.schemeCreate.confirmModal');
  const tCommon = useTranslations('common');
  const tSchemes = useTranslations('officer.schemes');

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={tConfirm('title')}
      description={tConfirm('description')}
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
            variant="primary"
            loading={submitting}
            disabled={submitting}
            onClick={() => void onConfirm()}
          >
            {tConfirm('confirmButton')}
          </Button>
        </>
      }
    >
      <dl className="grid grid-cols-1 gap-2.5 rounded-md border border-border bg-surface-2 p-3.5 text-sm sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-xs text-text-muted">{tConfirm('schemeTitle')}</dt>
          <dd className="font-bold text-text">{payload.title}</dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">
            {tConfirm('municipalityLabel')}
          </dt>
          <dd className="font-semibold text-text">
            {municipalityName} ({wardLabel})
          </dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">{tConfirm('categoryLabel')}</dt>
          <dd className="font-semibold text-text">{categoryName}</dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">{tConfirm('rateLabel')}</dt>
          <dd className="font-semibold text-text">
            {formatLocaleNumber(payload.subsidyPercentage, locale)}%
          </dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">{tConfirm('maxGrantLabel')}</dt>
          <dd className="font-semibold text-text">
            {formatMoney(payload.maxAmount, locale)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">{tConfirm('quotaLabel')}</dt>
          <dd className="font-semibold text-text">
            {formatLocaleNumber(payload.totalQuota, locale)} {unitSymbol}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">{tConfirm('deadlineLabel')}</dt>
          <dd className="font-semibold text-text">
            {formatDeadline(payload.deadline, locale)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">{tConfirm('statusLabel')}</dt>
          <dd className="font-semibold text-text">
            {tSchemes(`statuses.${payload.status ?? 'ACTIVE'}`)}
          </dd>
        </div>
      </dl>
    </Modal>
  );
}
