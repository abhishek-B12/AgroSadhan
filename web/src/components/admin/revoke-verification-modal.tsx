'use client';

import { ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { adminRevokeUserVerification } from '@/lib/admin-client';
import { ApiError } from '@/lib/api-client';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { AdminRevokeResult } from '@/lib/types/admin';
import type { UserRole } from '@/lib/types/session';
import { createModerationReasonSchema } from '@/lib/validation/admin';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LazyHoldButton } from '@/components/ui/lazy-actions';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export interface RevokeVerificationModalProps {
  open: boolean;
  onClose: () => void;
  userId: number;
  displayName: string;
  role?: UserRole | null;
  locale: AppLocale;
  onCompleted: (result: AdminRevokeResult) => void;
}

export function RevokeVerificationModal({
  open,
  onClose,
  userId,
  displayName,
  role,
  locale,
  onCompleted,
}: RevokeVerificationModalProps) {
  const t = useTranslations('admin.users.revokeModal');
  const tCommon = useTranslations('common');
  const { toast } = useToast();

  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function runRevoke() {
    setReasonError(undefined);
    setApiError(null);

    const schema = createModerationReasonSchema(3, 500, t('reasonError'));
    const validation = schema.safeParse({ reason });
    if (!validation.success) {
      setReasonError(
        validation.error.flatten().fieldErrors.reason?.[0] ?? t('reasonError'),
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await adminRevokeUserVerification(
        userId,
        validation.data.reason,
      );
      const countText = formatLocaleNumber(result.cancelledClaims, locale, 0);
      toast({
        variant: 'success',
        title: t('successTitle'),
        description: t('successBody', { count: countText }),
      });
      onCompleted(result);
      onClose();
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : t('genericError');
      setApiError(msg);
      toast({ variant: 'danger', title: t('errorTitle'), description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runRevoke();
  }

  const reasonValid = reason.trim().length >= 3;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('title', { name: displayName })}
      description={
        role
          ? t('subtitleRole', { role, id: String(userId) })
          : t('subtitleId', { id: String(userId) })
      }
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {tCommon('cancel')}
          </Button>
          <LazyHoldButton
            label={t('confirmButton')}
            variant="danger"
            disabled={submitting || !reasonValid}
            resetKey={`${userId}-${open ? '1' : '0'}-${apiError ?? ''}`}
            onConfirm={() => void runRevoke()}
          />
        </div>
      }
    >
      <form
        id="admin-revoke-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <div className="flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger-soft/50 p-3 text-sm text-text">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <p>{t('effectWarning')}</p>
        </div>

        <Field
          label={t('reasonLabel')}
          hint={t('reasonHint')}
          error={reasonError}
          required
        >
          <Textarea
            aria-label={t('reasonLabel')}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (reasonError) setReasonError(undefined);
            }}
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
