'use client';

import {
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import type { ClaimEstimateSummary } from '@/lib/claim-readiness';
import type { ApplyFormValues } from '@/lib/validation/farmer';
import type { CatalogScheme } from '@/lib/catalog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';

export function ApplyEstimateBox({
  estimate,
  locale,
  tApply,
}: {
  estimate: ClaimEstimateSummary | null;
  locale: AppLocale;
  tApply: (key: string, values?: Record<string, string | number>) => string;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-bold text-text">
          {tApply('estimateHeading')}
        </h3>
        <Badge variant="neutral">{tApply('estimateBadge')}</Badge>
      </div>

      {estimate ? (
        <div className="space-y-2 text-sm">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <p>
              <span className="text-text-muted">
                {tApply('benchmarkLabel')}:{' '}
              </span>
              <strong className="text-text">
                {formatMoney(estimate.standardPrice, locale)}
              </strong>
            </p>
            <p>
              <span className="text-text-muted">
                {tApply('estimatedTotalGrantLabel')}:{' '}
              </span>
              <strong className="text-primary">
                {formatMoney(estimate.totalGrant, locale)}
              </strong>
            </p>
            <p>
              <span className="text-text-muted">
                {tApply('estimatedTotalPayLabel')}:{' '}
              </span>
              <strong className="text-text">
                {formatMoney(estimate.totalFarmerPay, locale)}
              </strong>
            </p>
          </div>
          <p className="text-xs text-text-muted">{tApply('estimateNote')}</p>
        </div>
      ) : (
        <p className="text-sm text-text-muted">
          {tApply('amountSetByMunicipality')}
        </p>
      )}
    </div>
  );
}

export interface ApplyConfirmModalProps {
  pendingValues: ApplyFormValues | null;
  scheme: CatalogScheme;
  citizenshipDocName: string;
  landDocName: string;
  estimate: ClaimEstimateSummary | null;
  submitting: boolean;
  locale: AppLocale;
  cancelLabel: string;
  tApply: (key: string, values?: Record<string, string | number>) => string;
  onClose: () => void;
  onConfirm: () => void;
}

export function ApplyConfirmModal({
  pendingValues,
  scheme,
  citizenshipDocName,
  landDocName,
  estimate,
  submitting,
  locale,
  cancelLabel,
  tApply,
  onClose,
  onConfirm,
}: ApplyConfirmModalProps) {
  return (
    <Sheet
      open={Boolean(pendingValues)}
      onClose={onClose}
      title={tApply('confirmModalTitle')}
      description={tApply('confirmModalDescription')}
    >
      {pendingValues ? (
        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">{tApply('summaryScheme')}</dt>
            <dd className="font-semibold text-text">{scheme.title}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">{tApply('summaryUnits')}</dt>
            <dd className="font-semibold text-text">
              {formatLocaleNumber(pendingValues.requestedUnits, locale)}{' '}
              {scheme.unit.symbol}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">{tApply('landAreaLabel')}</dt>
            <dd className="font-semibold text-text">
              {pendingValues.landArea}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">{tApply('citizenshipDocLabel')}</dt>
            <dd className="truncate font-medium text-text">
              {citizenshipDocName}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">{tApply('landDocLabel')}</dt>
            <dd className="truncate font-medium text-text">{landDocName}</dd>
          </div>
          <div className="flex justify-between gap-2 border-t border-border pt-2">
            <dt className="text-text-muted">
              {tApply('estimatedTotalGrantLabel')}
            </dt>
            <dd className="font-bold text-primary">
              {estimate
                ? formatMoney(estimate.totalGrant, locale)
                : tApply('amountSetByMunicipality')}
            </dd>
          </div>
        </dl>
      ) : null}

      <div
        data-testid="sheet-thumb-actions"
        className="sticky -bottom-4 -mx-5 mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-surface px-5 py-3"
      >
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={submitting}
          onClick={onClose}
        >
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={submitting}
          morphStatus={submitting ? 'loading' : 'idle'}
          onClick={onConfirm}
        >
          {tApply('confirmSubmitButton')}
        </Button>
      </div>
    </Sheet>
  );
}
