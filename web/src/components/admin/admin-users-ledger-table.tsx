'use client';

import { MapPin, ShieldBan } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { AppLocale } from '@/lib/formatters';
import type { AdminUserSummary } from '@/lib/types/admin';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { Button } from '@/components/ui/button';
import {
  ConsoleLedgerTable,
  LedgerStatusLabel,
} from '@/components/ui/ledger-list';

function statusTone(status: AdminUserSummary['verificationStatus']) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'PENDING_VERIFICATION') return 'warning' as const;
  if (status === 'REJECTED') return 'danger' as const;
  return 'neutral' as const;
}

export function AdminUsersLedgerTable({
  users,
  locale,
  onSelectWard,
  onSelectRevoke,
}: {
  users: AdminUserSummary[];
  locale: AppLocale;
  onSelectWard: (user: AdminUserSummary) => void;
  onSelectRevoke: (user: AdminUserSummary) => void;
}) {
  const t = useTranslations('admin.users');

  return (
    <ConsoleLedgerTable
      caption={t('searchLabel')}
      className="hidden md:block"
    >
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">{t('fields.contact')}</th>
          <th scope="col">{t('roleFilterLabel')}</th>
          <th scope="col">{t('statusFilterLabel')}</th>
          <th scope="col">{t('fields.place')}</th>
          <th scope="col">{t('fields.registered')}</th>
          <th scope="col" className="text-right">Action</th>
        </tr>
      </thead>
      <tbody>
        {users.map((user) => (
          <tr
            key={user.id}
            data-user-id={user.id}
            className="hover:bg-surface-2/60"
          >
            <td className="font-mono text-xs tabular-nums text-text-muted">
              #{user.id}
            </td>
            <td>
              <p className="font-semibold text-text">{user.name}</p>
              <p className="font-mono text-xs text-text-muted">
                {user.email || user.phone || t('notAvailable')}
              </p>
            </td>
            <td className="whitespace-nowrap">
              {user.role ? (
                <LedgerStatusLabel
                  label={t(`roles.${user.role}`)}
                  tone="info"
                />
              ) : (
                '—'
              )}
            </td>
            <td className="whitespace-nowrap">
              <LedgerStatusLabel
                label={t(`statuses.${user.verificationStatus ?? 'UNKNOWN'}`)}
                tone={statusTone(user.verificationStatus)}
              />
            </td>
            <td className="text-text-muted">
              {user.municipalityName
                ? user.wardNumber !== null
                  ? `${user.municipalityName} - ${t('wardPrefix')} ${user.wardNumber}`
                  : user.municipalityName
                : t('notAvailable')}
            </td>
            <td className="whitespace-nowrap">
              {user.createdAt ? (
                <BsDateDisplay value={user.createdAt} locale={locale} />
              ) : (
                <span className="text-text-muted">{t('notAvailable')}</span>
              )}
            </td>
            <td className="text-right whitespace-nowrap">
              <div className="inline-flex items-center gap-1.5">
                {user.canEditWard ? (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => onSelectWard(user)}
                  >
                    {t('actions.correctWard')}
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    {t('actions.protectedRole')}
                  </Button>
                )}
                {user.canRevoke ? (
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => onSelectRevoke(user)}
                  >
                    {t('actions.revoke')}
                  </Button>
                ) : null}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </ConsoleLedgerTable>
  );
}
