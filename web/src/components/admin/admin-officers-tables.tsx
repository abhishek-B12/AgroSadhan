'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { AppLocale } from '@/lib/formatters';
import type {
  AdminOfficerInvite,
  AdminOfficerItem,
  OfficerInviteStatus,
} from '@/lib/types/admin';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { Button } from '@/components/ui/button';
import {
  ConsoleLedgerTable,
  LedgerStatusLabel,
} from '@/components/ui/ledger-list';

function inviteTone(status: OfficerInviteStatus) {
  if (status === 'pending') return 'info' as const;
  if (status === 'used') return 'success' as const;
  return 'neutral' as const;
}

export function AdminInvitesLedgerTable({
  invites,
  locale,
  onRevoke,
}: {
  invites: AdminOfficerInvite[];
  locale: AppLocale;
  onRevoke: (invite: AdminOfficerInvite) => void;
}) {
  const t = useTranslations('admin.officers');

  return (
    <ConsoleLedgerTable
      caption={t('invites.heading')}
      className="hidden md:block"
    >
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">Email</th>
          <th scope="col">Post / Municipality</th>
          <th scope="col">Status</th>
          <th scope="col">Created</th>
          <th scope="col">Expires</th>
          <th scope="col" className="text-right">Action</th>
        </tr>
      </thead>
      <tbody>
        {invites.map((invite) => (
          <tr
            key={invite.id}
            data-invite-id={invite.id}
            className="hover:bg-surface-2/60"
          >
            <td className="font-mono text-xs tabular-nums text-text-muted">
              #{invite.id}
            </td>
            <td className="font-mono text-xs text-text">{invite.email}</td>
            <td className="text-text-muted">
              {invite.officerPost} · {invite.municipality}
            </td>
            <td className="whitespace-nowrap">
              <LedgerStatusLabel
                label={t(`invites.status.${invite.status}`)}
                tone={inviteTone(invite.status)}
              />
            </td>
            <td className="whitespace-nowrap">
              <BsDateDisplay value={invite.createdAt} locale={locale} />
            </td>
            <td className="whitespace-nowrap">
              <BsDateDisplay value={invite.expiresAt} locale={locale} />
            </td>
            <td className="text-right whitespace-nowrap">
              {invite.status === 'pending' ? (
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => onRevoke(invite)}
                >
                  {t('invites.revokeButton')}
                </Button>
              ) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </ConsoleLedgerTable>
  );
}

export function AdminOfficersLedgerTable({
  officers,
  locale,
}: {
  officers: AdminOfficerItem[];
  locale: AppLocale;
}) {
  const t = useTranslations('admin.officers');

  return (
    <ConsoleLedgerTable
      caption={t('list.heading')}
      className="hidden md:block"
    >
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">Name</th>
          <th scope="col">Post / Municipality</th>
          <th scope="col">Contact</th>
          <th scope="col">Status</th>
          <th scope="col">Created</th>
        </tr>
      </thead>
      <tbody>
        {officers.map((officer) => (
          <tr
            key={officer.id}
            data-officer-id={officer.id}
            className="hover:bg-surface-2/60"
          >
            <td className="font-mono text-xs tabular-nums text-text-muted">
              #{officer.id}
            </td>
            <td className="font-semibold text-text">{officer.name}</td>
            <td className="text-text-muted">
              {officer.officerPost || t('list.noPost')} ·{' '}
              {officer.municipality || t('list.noMunicipality')}
            </td>
            <td className="font-mono text-xs text-text-muted">
              {officer.email} · {officer.phone}
            </td>
            <td className="whitespace-nowrap">
              <LedgerStatusLabel
                label={t('list.statusUnavailable')}
                tone="neutral"
              />
            </td>
            <td className="whitespace-nowrap">
              <BsDateDisplay value={officer.createdAt} locale={locale} />
            </td>
          </tr>
        ))}
      </tbody>
    </ConsoleLedgerTable>
  );
}
