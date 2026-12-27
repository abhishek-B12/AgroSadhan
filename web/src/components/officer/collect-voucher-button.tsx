'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import type { AppLocale } from '@/lib/formatters';
import { collectVoucher } from '@/lib/officer-client';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { LazyHoldButton } from '@/components/ui/lazy-actions';
import { LedgerStatusLabel } from '@/components/ui/ledger-list';
import { useToast } from '@/components/ui/toast';

export interface CollectVoucherButtonProps {
  applicationId?: number;
  initialCollected?: boolean;
  initialCollectedAt?: string | null;
  initialCollectedByName?: string | null;
  locale: AppLocale;
}

export function CollectVoucherButton({
  applicationId,
  initialCollected = false,
  initialCollectedAt = null,
  initialCollectedByName = null,
  locale,
}: CollectVoucherButtonProps) {
  const t = useTranslations('officer.vouchers');
  const { toast } = useToast();
  const router = useRouter();

  const [collected, setCollected] = useState(initialCollected);
  const [collectedAt, setCollectedAt] = useState<string | null>(initialCollectedAt);
  const [collectedByName, setCollectedByName] = useState<string | null>(initialCollectedByName);
  const [busy, setBusy] = useState(false);

  if (collected) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2 rounded-md border border-success/40 bg-success-soft px-3 py-1.5 text-xs">
        <LedgerStatusLabel label={t('collectedStamp')} tone="success" />
        {collectedAt ? <BsDateDisplay value={collectedAt} locale={locale} inline /> : null}
        {collectedByName ? (
          <span className="text-text-muted">{collectedByName}</span>
        ) : null}
      </div>
    );
  }

  if (!applicationId) return null;

  const handleCollect = async () => {
    setBusy(true);
    try {
      const updated = await collectVoucher(applicationId);
      setCollected(true);
      setCollectedAt(updated.collectedAt ?? new Date().toISOString());
      setCollectedByName(updated.collectedByName ?? null);
      toast({ variant: 'success', title: t('collectSuccess') });
      router.refresh();
    } catch (error) {
      toast({
        variant: 'danger',
        title: error instanceof ApiError ? error.message : t('collectError'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <LazyHoldButton
      label={t('markCollectedButton')}
      variant="primary"
      disabled={busy}
      resetKey={applicationId}
      onConfirm={() => void handleCollect()}
    />
  );
}
