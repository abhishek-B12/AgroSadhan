'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { checkRequiredAccountDocuments } from '@/lib/officer-normalizers';
import type { PendingVerificationWithDocs } from '@/lib/types/officer';
import { Button, ConsoleLedgerTable, LedgerStatusLabel } from '@/components/ui';
import { BsDateDisplay } from '@/components/ui/bs-date-display';

export interface VerificationsLedgerTableProps {
  items: PendingVerificationWithDocs[];
  locale: AppLocale;
  focusedIndex: number;
  onApprove: (entry: PendingVerificationWithDocs) => void;
  onReject: (entry: PendingVerificationWithDocs) => void;
}

export function VerificationsLedgerTable({
  items,
  locale,
  focusedIndex,
  onApprove,
  onReject,
}: VerificationsLedgerTableProps) {
  const tVerif = useTranslations('officer.verifications');

  return (
    <ConsoleLedgerTable
      caption={tVerif('roleFilterLabel')}
      className="hidden md:block"
    >
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">{tVerif('businessNameLabel')}</th>
          <th scope="col">{tVerif('roleFilterLabel')}</th>
          <th scope="col">{tVerif('citizenshipLabel')} / PAN</th>
          <th scope="col">{tVerif('checklistHeading')}</th>
          <th scope="col">{tVerif('registeredAt', { date: '' }).trim()}</th>
          <th scope="col" className="text-right">
            {tVerif('approveButton')} / {tVerif('rejectButton')}
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((entry, idx) => {
          const { account, documents } = entry;
          const docCheck = checkRequiredAccountDocuments(
            account.role,
            documents,
          );
          const idCode =
            account.role === 'FARMER'
              ? account.citizenshipNumber || '—'
              : account.vendorProfile?.panNumber || '—';
          return (
            <tr
              key={account.id}
              data-verification-id={account.id}
              data-row-focused={focusedIndex === idx ? 'true' : undefined}
              className={cn(
                'hover:bg-surface-2/60',
                focusedIndex === idx
                  ? 'bg-accent-soft outline outline-2 -outline-offset-2 outline-primary'
                  : '',
              )}
            >
              <td className="font-mono text-xs tabular-nums text-text-muted">
                #{account.id}
              </td>
              <td>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-semibold text-text">{account.name}</p>
                  {account.verificationNotes?.startsWith('Re-review:') ? (
                    <LedgerStatusLabel
                      label={tVerif('reReviewBadge')}
                      tone="warning"
                    />
                  ) : null}
                </div>
                <p className="font-mono text-xs text-text-muted">
                  {account.phone}
                </p>
                {account.verificationNotes?.startsWith('Re-review:') ? (
                  <p className="mt-0.5 text-xs text-text-muted">
                    {account.verificationNotes}
                  </p>
                ) : null}
              </td>
              <td className="whitespace-nowrap">
                <LedgerStatusLabel
                  label={tVerif(`roles.${account.role}`)}
                  tone={account.role === 'FARMER' ? 'info' : 'neutral'}
                />
              </td>
              <td className="font-mono text-xs tabular-nums text-text">
                {idCode}
              </td>
              <td className="whitespace-nowrap">
                <LedgerStatusLabel
                  label={`${formatLocaleNumber(documents.length, locale, 0)} doc`}
                  tone={docCheck.complete ? 'success' : 'warning'}
                />
              </td>
              <td className="whitespace-nowrap">
                <BsDateDisplay value={account.createdAt} locale={locale} />
              </td>
              <td className="text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!docCheck.complete}
                    leftIcon={
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    }
                    onClick={() => onApprove(entry)}
                  >
                    {tVerif('approveButton')}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    leftIcon={
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    }
                    onClick={() => onReject(entry)}
                  >
                    {tVerif('rejectButton')}
                  </Button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </ConsoleLedgerTable>
  );
}
