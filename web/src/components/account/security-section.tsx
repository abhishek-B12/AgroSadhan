'use client';

import { AlertCircle, KeyRound, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ApiError, apiFetch } from '@/lib/api-client';
import { Button, Card, CardContent, Field, Input, Modal, PasswordInput, useToast } from '@/components/ui';
import { LazyHoldButton } from '@/components/ui/lazy-actions';

export function SecuritySection() {
  const t = useTranslations('account');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPwdError(null);
    if (!currentPassword.trim()) {
      setPwdError(t('currentPasswordRequired'));
      return;
    }
    if (newPassword.length < 8 || !/^(?=.*[A-Za-z])(?=.*\d).+$/.test(newPassword)) {
      setPwdError(t('newPasswordRule'));
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch('/api/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setPwdError(
          Array.isArray(body?.message)
            ? body.message.join(' ')
            : body?.message || t('passwordUpdateError'),
        );
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      toast({ variant: 'success', title: t('passwordUpdateSuccess') });
      router.refresh();
    } catch {
      setPwdError(t('passwordUpdateError'));
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword.trim()) {
      setDeleteError(t('currentPasswordRequired'));
      return;
    }
    setDeleteError(null);
    setDeleting(true);
    try {
      await apiFetch('/users/me', {
        method: 'DELETE',
        body: JSON.stringify({ currentPassword: deletePassword }),
        cache: 'no-store',
      });
      await fetch('/api/session', { method: 'DELETE' });
      toast({ variant: 'success', title: t('deleteAccountSuccess') });
      setDeleteOpen(false);
      router.push('/login');
      router.refresh();
    } catch (error) {
      setDeleteError(error instanceof ApiError ? error.message : t('deleteAccountError'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-6 p-5">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-text">
            <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{t('securityHeading')}</span>
          </h2>
          <p className="text-sm text-text-muted">{t('securityDescription')}</p>
        </div>

        <form noValidate onSubmit={handleChangePassword} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="sec-current-password" label={t('currentPasswordLabel')} required>
            <PasswordInput
              id="sec-current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={savingPwd}
            />
          </Field>
          <Field id="sec-new-password" label={t('newPasswordLabel')} hint={t('newPasswordRule')} required>
            <PasswordInput
              id="sec-new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={savingPwd}
            />
          </Field>

          {pwdError ? (
            <div role="alert" className="sm:col-span-2 flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-text">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              <span>{pwdError}</span>
            </div>
          ) : null}

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
            <Button type="submit" loading={savingPwd}>
              {t('changePasswordButton')}
            </Button>
            <Button
              type="button"
              variant="danger"
              leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                setDeletePassword('');
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              {t('deleteAccountButton')}
            </Button>
          </div>
        </form>

        <Modal
          open={deleteOpen}
          onClose={() => { if (!deleting) setDeleteOpen(false); }}
          title={t('deleteAccountModalTitle')}
          description={t('deleteAccountModalBody')}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={deleting} onClick={() => setDeleteOpen(false)}>
                {tCommon('cancel')}
              </Button>
              <LazyHoldButton
                label={t('deleteAccountConfirmButton')}
                variant="danger"
                disabled={deleting || deletePassword.trim().length === 0}
                resetKey={`${deleteOpen ? '1' : '0'}-${deleteError ?? ''}`}
                onConfirm={() => void handleDeleteAccount()}
              />
            </div>
          }
        >
          <div className="space-y-3">
            <Field id="delete-account-password" label={t('currentPasswordLabel')} required>
              <Input
                id="delete-account-password"
                type="password"
                value={deletePassword}
                onChange={(e) => {
                  setDeletePassword(e.target.value);
                  if (deleteError) setDeleteError(null);
                }}
                disabled={deleting}
              />
            </Field>
            {deleteError ? (
              <p role="alert" className="text-sm font-medium text-danger">{deleteError}</p>
            ) : null}
          </div>
        </Modal>
      </CardContent>
    </Card>
  );
}
