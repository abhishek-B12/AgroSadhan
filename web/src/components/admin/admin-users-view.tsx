'use client';

import { Info, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { normalizeDigits, type AppLocale } from '@/lib/formatters';
import type { AdminUserSummary } from '@/lib/types/admin';
import type { CatalogMunicipality } from '@/lib/types/catalog';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { AdminUserDirectCard } from './admin-user-direct-card';
import { AdminUserRow } from './admin-user-row';
import { AdminUsersLedgerTable } from './admin-users-ledger-table';
import { RevokeVerificationModal } from './revoke-verification-modal';
import { UserWardModal } from './user-ward-modal';

export interface AdminUsersViewProps {
  initialUsers: AdminUserSummary[];
  municipalities: CatalogMunicipality[];
  locale: AppLocale;
}

const PAGE_SIZE = 12;

export function AdminUsersView({
  initialUsers,
  municipalities,
  locale,
}: AdminUsersViewProps) {
  const t = useTranslations('admin.users');
  const router = useRouter();

  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);

  const [wardTarget, setWardTarget] = useState<{
    id: number;
    name: string;
    municipalityName?: string | null;
    wardNumber?: number | null;
  } | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{
    id: number;
    name: string;
    role?: AdminUserSummary['role'];
  } | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeDigits(searchText.trim().toLowerCase());
    return initialUsers.filter((user) => {
      if (roleFilter !== 'ALL' && user.role !== roleFilter) return false;
      if (
        statusFilter !== 'ALL' &&
        (user.verificationStatus ?? 'UNKNOWN') !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${user.id} ${user.name} ${user.email ?? ''} ${user.phone ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialUsers, roleFilter, statusFilter, searchText]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const openWard = (u: AdminUserSummary) =>
    setWardTarget({
      id: u.id,
      name: u.name,
      municipalityName: u.municipalityName,
      wardNumber: u.wardNumber,
    });
  const openRevoke = (u: AdminUserSummary) =>
    setRevokeTarget({ id: u.id, name: u.name, role: u.role });

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-sm">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-text">{t('gapNoticeTitle')}</p>
          <p className="text-text-muted">{t('gapNoticeBody')}</p>
        </div>
      </div>

      <AdminUserDirectCard
        onOpenWardModal={(id) =>
          setWardTarget({ id, name: t('directUserName', { id: String(id) }) })
        }
        onOpenRevokeModal={(id) =>
          setRevokeTarget({ id, name: t('directUserName', { id: String(id) }) })
        }
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <Input
            aria-label={t('searchLabel')}
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
            placeholder={t('searchPlaceholder')}
          />

          <Select
            aria-label={t('roleFilterLabel')}
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">{t('roles.ALL')}</option>
            <option value="FARMER">{t('roles.FARMER')}</option>
            <option value="VENDOR">{t('roles.VENDOR')}</option>
            <option value="OFFICER">{t('roles.OFFICER')}</option>
            <option value="ADMIN">{t('roles.ADMIN')}</option>
          </Select>

          <Select
            aria-label={t('statusFilterLabel')}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">{t('statuses.ALL')}</option>
            <option value="VERIFIED">{t('statuses.VERIFIED')}</option>
            <option value="PENDING_VERIFICATION">
              {t('statuses.PENDING_VERIFICATION')}
            </option>
            <option value="REJECTED">{t('statuses.REJECTED')}</option>
            <option value="UNVERIFIED">{t('statuses.UNVERIFIED')}</option>
            <option value="UNKNOWN">{t('statuses.UNKNOWN')}</option>
          </Select>
        </CardContent>
      </Card>

      {pagedUsers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <div className="space-y-3">
          <div className="space-y-3 md:hidden">
            {pagedUsers.map((user) => (
              <AdminUserRow
                key={user.id}
                user={user}
                locale={locale}
                onSelectWard={openWard}
                onSelectRevoke={openRevoke}
              />
            ))}
          </div>

          <AdminUsersLedgerTable
            users={pagedUsers}
            locale={locale}
            onSelectWard={openWard}
            onSelectRevoke={openRevoke}
          />

          <Pagination
            page={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}

      {wardTarget ? (
        <UserWardModal
          key={`ward-${wardTarget.id}`}
          open
          onClose={() => setWardTarget(null)}
          userId={wardTarget.id}
          displayName={wardTarget.name}
          currentMunicipalityName={wardTarget.municipalityName}
          currentWardNumber={wardTarget.wardNumber}
          municipalities={municipalities}
          locale={locale}
          onCompleted={() => router.refresh()}
        />
      ) : null}

      {revokeTarget ? (
        <RevokeVerificationModal
          key={`revoke-${revokeTarget.id}`}
          open
          onClose={() => setRevokeTarget(null)}
          userId={revokeTarget.id}
          displayName={revokeTarget.name}
          role={revokeTarget.role}
          locale={locale}
          onCompleted={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}
