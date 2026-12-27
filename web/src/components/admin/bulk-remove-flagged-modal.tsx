'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { removeVendorFlaggedProducts } from '@/lib/admin-client';
import { ApiError } from '@/lib/api-client';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { AdminRemoveFlaggedResult } from '@/lib/types/admin';
import { Button } from '@/components/ui/button';
import { LazyHoldButton } from '@/components/ui/lazy-actions';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export interface BulkRemoveFlaggedModalProps {
  open: boolean;
  onClose: () => void;
  vendorUserId: number;
  businessName: string;
  flaggedCount: number;
  locale: AppLocale;
  onCompleted: (result: AdminRemoveFlaggedResult) => void;
}

export function BulkRemoveFlaggedModal({
  open,
  onClose,
  vendorUserId,
  businessName,
  flaggedCount,
  locale,
  onCompleted,
}: BulkRemoveFlaggedModalProps) {
  const t = useTranslations('admin.vendors.bulkRemoveModal');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const countText = formatLocaleNumber(flaggedCount, locale, 0);

  async function handleConfirm() {
    setSubmitting(true);
    try {
      const result = await removeVendorFlaggedProducts(vendorUserId);
      toast({
        variant: 'success',
        title: t('successTitle'),
        description: t('successBody', {
          count: formatLocaleNumber(result.deletedCount, locale, 0),
          business: businessName,
        }),
      });
      onCompleted(result);
      onClose();
    } catch (error) {
      toast({
        variant: 'danger',
        title: t('errorTitle'),
        description:
          error instanceof ApiError ? error.message : tCommon('error'),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('title')}
      description={t('description', {
        count: countText,
        business: businessName,
      })}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {tCommon('cancel')}
          </Button>
          <LazyHoldButton
            label={t('confirmButton', { count: countText })}
            variant="danger"
            disabled={submitting}
            resetKey={`${vendorUserId}-${open ? '1' : '0'}`}
            onConfirm={() => void handleConfirm()}
          />
        </div>
      }
    >
      <p className="text-sm text-text-muted">{t('warningBody')}</p>
    </Modal>
  );
}
