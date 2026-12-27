'use client';

import { Info, ShieldCheck, Ticket, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { revokeOfficerInvite } from '@/lib/admin-client';
import { ApiError } from '@/lib/api-client';
import {
  formatDate,
  formatLocaleNumber,
  type AppLocale,
} from '@/lib/formatters';
import type {
  AdminOfficerInvite,
  AdminOfficerItem,
  OfficerInviteStatus,
} from '@/lib/types/admin';
import type { CatalogMunicipality } from '@/lib/types/catalog';
import {
  AdminInvitesLedgerTable,
  AdminOfficersLedgerTable,
} from './admin-officers-tables';
import { OfficerInviteForm } from './officer-invite-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LedgerStatusLabel } from '@/components/ui/ledger-list';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export interface AdminOfficersViewProps {
  officers: AdminOfficerItem[];
  invites: AdminOfficerInvite[];
  municipalities: CatalogMunicipality[];
  demoMode: boolean;
  locale: AppLocale;
}

function inviteTone(status: OfficerInviteStatus) {
  if (status === 'pending') return 'info' as const;
  if (status === 'used') return 'success' as const;
  return 'neutral' as const;
}

export function AdminOfficersView({
  officers,
  invites,
  municipalities,
  demoMode,
  locale,
}: AdminOfficersViewProps) {
  const t = useTranslations('admin.officers');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const { toast } = useToast();

  const [revokeTarget, setRevokeTarget] = useState<AdminOfficerInvite | null>(
    null,
  );
  const [revoking, setRevoking] = useState(false);

  async function confirmRevokeInvite() {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await revokeOfficerInvite(revokeTarget.id);
      toast({
        variant: 'success',
        title: t('invites.revokeSuccessTitle'),
        description: t('invites.revokeSuccessBody', {
          email: revokeTarget.email,
        }),
      });
      setRevokeTarget(null);
      router.refresh();
    } catch (error) {
      toast({
        variant: 'danger',
        title: t('invites.revokeErrorTitle'),
        description:
          error instanceof ApiError ? error.message : tCommon('error'),
      });
    } finally {
      setRevoking(false);
    }
  }

  return (
    <div className="space-y-8">
      <OfficerInviteForm
        municipalities={municipalities}
        demoMode={demoMode}
        locale={locale}
        onCreated={() => router.refresh()}
      />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-text">
            {t('invites.heading')}
          </h2>
          <Badge variant="neutral">
            {formatLocaleNumber(invites.length, locale, 0)}
          </Badge>
        </div>

        {invites.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-6 w-6" />}
            title={t('invites.emptyTitle')}
            description={t('invites.emptyDescription')}
          />
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {invites.map((invite) => (
                <Card key={invite.id} data-invite-id={invite.id}>
                  <CardContent className="flex flex-col gap-3 p-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-text-muted">
                          #{invite.id}
                        </span>
                        <span className="font-semibold text-text">
                          {invite.email}
                        </span>
                        <LedgerStatusLabel
                          label={t(`invites.status.${invite.status}`)}
                          tone={inviteTone(invite.status)}
                        />
                      </div>
                      <p className="text-sm text-text-muted">
                        {invite.officerPost} · {invite.municipality}
                      </p>
                      <p className="text-xs text-text-muted">
                        {t('invites.dates', {
                          createdAt: formatDate(invite.createdAt, locale),
                          expiresAt: formatDate(invite.expiresAt, locale),
                        })}
                      </p>
                    </div>
                    {invite.status === 'pending' ? (
                      <Button
                        variant="danger"
                        size="sm"
                        leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                        onClick={() => setRevokeTarget(invite)}
                      >
                        {t('invites.revokeButton')}
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>

            <AdminInvitesLedgerTable
              invites={invites}
              locale={locale}
              onRevoke={setRevokeTarget}
            />
          </>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-text">
            {t('list.heading')}
          </h2>
          <Badge variant="neutral">
            {formatLocaleNumber(officers.length, locale, 0)}
          </Badge>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface p-4 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
          <p className="text-text-muted">{t('list.statusGapNotice')}</p>
        </div>

        {officers.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title={t('list.emptyTitle')}
            description={t('list.emptyDescription')}
          />
        ) : (
          <>
            <div className="grid gap-3 md:hidden">
              {officers.map((officer) => (
                <Card key={officer.id} data-officer-id={officer.id}>
                  <CardContent className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-base font-semibold text-text">
                        {officer.name}
                      </span>
                      <LedgerStatusLabel
                        label={t('list.statusUnavailable')}
                        tone="neutral"
                      />
                    </div>
                    <p className="text-sm text-text-muted">
                      {officer.officerPost || t('list.noPost')} ·{' '}
                      {officer.municipality || t('list.noMunicipality')}
                    </p>
                    <p className="font-mono text-xs text-text-muted">
                      {officer.email} · {officer.phone}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <AdminOfficersLedgerTable officers={officers} locale={locale} />
          </>
        )}
      </section>

      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={t('invites.revokeModalTitle')}
        description={
          revokeTarget
            ? t('invites.revokeModalBody', { email: revokeTarget.email })
            : undefined
        }
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setRevokeTarget(null)}
              disabled={revoking}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              variant="danger"
              loading={revoking}
              onClick={confirmRevokeInvite}
            >
              {t('invites.revokeConfirmButton')}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-text-muted">{t('invites.revokeModalHint')}</p>
      </Modal>
    </div>
  );
}
