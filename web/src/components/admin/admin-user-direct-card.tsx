'use client';

import { KeyRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { parseAdminPositiveId } from '@/lib/validation/admin';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export interface AdminUserDirectCardProps {
  onOpenWardModal: (userId: number) => void;
  onOpenRevokeModal: (userId: number) => void;
}

export function AdminUserDirectCard({
  onOpenWardModal,
  onOpenRevokeModal,
}: AdminUserDirectCardProps) {
  const t = useTranslations('admin.users.directLookup');
  const [rawId, setRawId] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);

  function trigger(mode: 'ward' | 'revoke') {
    const parsed = parseAdminPositiveId(rawId);
    if (!parsed) {
      setError(t('invalidId'));
      return;
    }
    setError(undefined);
    if (mode === 'ward') {
      onOpenWardModal(parsed);
    } else {
      onOpenRevokeModal(parsed);
    }
  }

  return (
    <Card data-testid="direct-user-action-card">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start gap-2.5">
          <KeyRound
            className="mt-0.5 h-5 w-5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-text">{t('title')}</h2>
            <p className="text-sm text-text-muted">{t('description')}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field
            label={t('userIdLabel')}
            error={error}
            className="sm:w-52"
          >
            <Input
              aria-label={t('userIdLabel')}
              inputMode="numeric"
              value={rawId}
              onChange={(e) => setRawId(e.target.value)}
              placeholder={t('userIdPlaceholder')}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => trigger('ward')}>
              {t('correctWardAction')}
            </Button>
            <Button variant="danger" onClick={() => trigger('revoke')}>
              {t('revokeAction')}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
