'use client';

import { useTranslations } from 'next-intl';
import type { AppLocale } from '@/lib/formatters';
import { checkRequiredAccountDocuments } from '@/lib/officer-normalizers';
import type { PendingVerificationWithDocs } from '@/lib/types/officer';
import { Button, ConsoleLedgerTable, LedgerStatusLabel } from '@/components/ui';
import { BsDateDisplay } from '@/components/ui/bs-date-display';

export function RejectedVerificationsTable({
  items,
  locale,
  onApprove,
}: {
  items: PendingVerificationWithDocs[];
  locale: AppLocale;
  onApprove: (entry: PendingVerificationWithDocs) => void;
}) {
  const tVerif = useTranslations('officer.verifications');

  return (
    <ConsoleLedgerTable caption={tVerif('statusTabs.rejected')}>
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">{tVerif('businessNameLabel')}</th>
          <th scope="col">{tVerif('roleFilterLabel')}</th>
          <th scope="col">{tVerif('rejectionReasonCol')}</th>
          <th scope="col">{tVerif('reviewedDateCol')}</th>
          <th scope="col" className="text-right">{tVerif('approveButton')}</th>
        </tr>
      </thead>
      <tbody>
        {items.map((entry) => {
          const docCheck = checkRequiredAccountDocuments(entry.account.role, entry.documents);
          return (
            <tr key={entry.account.id} data-rejected-id={entry.account.id}>
              <td className="font-mono text-xs tabular-nums text-text-muted">#{entry.account.id}</td>
              <td>
                <p className="font-semibold text-text">{entry.account.name}</p>
                <p className="font-mono text-xs text-text-muted">{entry.account.phone}</p>
              </td>
              <td>
                <LedgerStatusLabel label={tVerif(`roles.${entry.account.role}`)} tone="danger" />
              </td>
              <td className="max-w-[260px] text-sm text-text">{entry.account.verificationNotes || '—'}</td>
              <td className="whitespace-nowrap">
                {entry.account.verifiedAt ? (
                  <BsDateDisplay value={entry.account.verifiedAt} locale={locale} />
                ) : (
                  '—'
                )}
              </td>
              <td className="text-right whitespace-nowrap">
                <Button
                  size="sm"
                  disabled={!docCheck.complete}
                  onClick={() => onApprove(entry)}
                >
                  {tVerif('approveButton')}
                </Button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </ConsoleLedgerTable>
  );
}
