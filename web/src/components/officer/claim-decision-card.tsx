'use client';

import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, Card, CardContent, Field, Textarea } from '@/components/ui';

export interface ClaimDecisionCardProps {
  hasMissingDoc: boolean;
  checkName: boolean;
  checkNumber: boolean;
  checkLand: boolean;
  inlineRemarks: string;
  onToggleName: (checked: boolean) => void;
  onToggleNumber: (checked: boolean) => void;
  onToggleLand: (checked: boolean) => void;
  onRemarksChange: (value: string) => void;
  onApprove: () => void;
  onReject: () => void;
}

export function ClaimDecisionCard({
  hasMissingDoc,
  checkName,
  checkNumber,
  checkLand,
  inlineRemarks,
  onToggleName,
  onToggleNumber,
  onToggleLand,
  onRemarksChange,
  onApprove,
  onReject,
}: ClaimDecisionCardProps) {
  const tDetail = useTranslations('officer.claimDetail');
  const checklistComplete = checkName && checkNumber && checkLand;

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <h2 className="text-lg font-bold text-text">
          {tDetail('decisionHeading')}
        </h2>

        <fieldset className="space-y-2 border-y border-border py-3 text-sm">
          <legend className="text-xs font-semibold uppercase tracking-wide text-text-muted">
            {tDetail('checklistHeading')}
          </legend>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={checkName}
              onChange={(e) => onToggleName(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>{tDetail('checkNameMatches')}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={checkNumber}
              onChange={(e) => onToggleNumber(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>{tDetail('checkNumberMatches')}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={checkLand}
              onChange={(e) => onToggleLand(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>{tDetail('checkLandMatches')}</span>
          </label>
        </fieldset>

        <Field
          id="claim-review-remarks"
          label={tDetail('remarksLabel')}
          hint={tDetail('remarksHint')}
        >
          <Textarea
            id="claim-review-remarks"
            rows={2}
            maxLength={500}
            value={inlineRemarks}
            onChange={(event) => onRemarksChange(event.target.value)}
            placeholder={tDetail('remarksPlaceholder')}
          />
        </Field>

        {hasMissingDoc ? (
          <p className="flex items-center gap-2 text-sm font-medium text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{tDetail('approvalBlockedMissingDoc')}</span>
          </p>
        ) : !checklistComplete ? (
          <p className="text-xs text-text-muted">
            {tDetail('checklistRequiredHint')}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="primary"
            disabled={hasMissingDoc || !checklistComplete}
            leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            onClick={onApprove}
          >
            {tDetail('approveButton')}
          </Button>
          <Button
            type="button"
            variant="danger"
            leftIcon={<XCircle className="h-4 w-4" aria-hidden="true" />}
            onClick={onReject}
          >
            {tDetail('rejectButton')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
