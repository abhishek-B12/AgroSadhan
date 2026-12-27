'use client';

import { Flag, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import {
  deleteAdminProduct,
  flagAdminProduct,
  unflagAdminProduct,
} from '@/lib/admin-client';
import { ApiError } from '@/lib/api-client';
import { createModerationReasonSchema } from '@/lib/validation/admin';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LazyHoldButton } from '@/components/ui/lazy-actions';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export interface ProductFlagModalProps {
  open: boolean;
  onClose: () => void;
  productId: number;
  productTitle: string;
  onCompleted: () => void;
}

export function ProductFlagModal({
  open,
  onClose,
  productId,
  productTitle,
  onCompleted,
}: ProductFlagModalProps) {
  const t = useTranslations('admin.moderation.flagModal');
  const tCommon = useTranslations('common');
  const { toast } = useToast();

  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | undefined>(undefined);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(undefined);
    setApiError(null);

    const schema = createModerationReasonSchema(3, 500, t('reasonError'));
    const parsed = schema.safeParse({ reason });
    if (!parsed.success) {
      setErrorMsg(
        parsed.error.flatten().fieldErrors.reason?.[0] ?? t('reasonError'),
      );
      return;
    }

    setSubmitting(true);
    try {
      await flagAdminProduct(productId, parsed.data.reason);
      toast({
        variant: 'success',
        title: t('successTitle'),
        description: t('successBody', { title: productTitle }),
      });
      onCompleted();
      onClose();
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : tCommon('error');
      setApiError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('title')}
      description={productTitle}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {tCommon('cancel')}
          </Button>
          <Button
            type="submit"
            form="admin-flag-product-form"
            variant="danger"
            leftIcon={<Flag className="h-4 w-4" aria-hidden="true" />}
            loading={submitting}
          >
            {t('confirmButton')}
          </Button>
        </div>
      }
    >
      <form
        id="admin-flag-product-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <p className="text-sm text-text-muted">{t('effectHint')}</p>

        <Field
          label={t('reasonLabel')}
          hint={t('reasonHint')}
          error={errorMsg}
          required
        >
          <Textarea
            aria-label={t('reasonLabel')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('reasonPlaceholder')}
            maxLength={500}
            disabled={submitting}
          />
        </Field>

        {apiError ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {apiError}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

export interface ProductModerationConfirmModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'unflag' | 'delete';
  productId: number;
  productTitle: string;
  onCompleted: () => void;
}

export function ProductModerationConfirmModal({
  open,
  onClose,
  mode,
  productId,
  productTitle,
  onCompleted,
}: ProductModerationConfirmModalProps) {
  const t = useTranslations(`admin.moderation.${mode}Modal`);
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  async function handleConfirm() {
    setSubmitting(true);
    try {
      if (mode === 'unflag') {
        await unflagAdminProduct(productId);
      } else {
        await deleteAdminProduct(productId);
      }
      toast({
        variant: 'success',
        title: t('successTitle'),
        description: t('successBody', { title: productTitle }),
      });
      onCompleted();
      onClose();
    } catch (error) {
      toast({
        variant: 'danger',
        title: tCommon('error'),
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
      description={productTitle}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {tCommon('cancel')}
          </Button>
          {mode === 'delete' ? (
            <LazyHoldButton
              label={t('confirmButton')}
              variant="danger"
              disabled={submitting}
              resetKey={`${productId}-${open ? '1' : '0'}`}
              onConfirm={() => void handleConfirm()}
            />
          ) : (
            <Button
              variant="primary"
              leftIcon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              loading={submitting}
              onClick={handleConfirm}
            >
              {t('confirmButton')}
            </Button>
          )}
        </div>
      }
    >
      <p className="text-sm text-text-muted">{t('warningBody')}</p>
    </Modal>
  );
}
