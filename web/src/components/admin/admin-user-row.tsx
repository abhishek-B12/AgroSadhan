'use client';

import { MapPin, ShieldBan, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  formatDate,
  formatLocaleNumber,
  type AppLocale,
} from '@/lib/formatters';
import type { AdminUserSummary } from '@/lib/types/admin';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

function statusVariant(
  status: AdminUserSummary['verificationStatus'],
): BadgeVariant {
  if (status === 'VERIFIED') return 'success';
  if (status === 'PENDING_VERIFICATION') return 'warning';
  if (status === 'REJECTED') return 'danger';
  return 'neutral';
}

export interface AdminUserRowProps {
  user: AdminUserSummary;
  locale: AppLocale;
  onSelectWard: (user: AdminUserSummary) => void;
  onSelectRevoke: (user: AdminUserSummary) => void;
}

export function AdminUserRow({
  user,
  locale,
  onSelectWard,
  onSelectRevoke,
}: AdminUserRowProps) {
  const t = useTranslations('admin.users');

  return (
    <Card data-user-id={user.id}>
      <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-text">
              {user.name}
            </span>
            <Badge variant="neutral">
              #{formatLocaleNumber(user.id, locale, 0)}
            </Badge>
            {user.role ? (
              <Badge variant="info">{t(`roles.${user.role}`)}</Badge>
            ) : null}
            <Badge variant={statusVariant(user.verificationStatus)}>
              {t(`statuses.${user.verificationStatus ?? 'UNKNOWN'}`)}
            </Badge>
          </div>

          <div className="grid gap-1 text-sm text-text-muted sm:grid-cols-2 lg:grid-cols-3">
            <span>
              {t('fields.contact')}:{' '}
              {user.email || user.phone || t('notAvailable')}
            </span>
            <span>
              {t('fields.phoneVerified')}:{' '}
              {user.isVerified === null
                ? t('notAvailable')
                : user.isVerified
                  ? t('yes')
                  : t('no')}
            </span>
            <span>
              {t('fields.place')}:{' '}
              {user.municipalityName
                ? user.wardNumber !== null
                  ? `${user.municipalityName} - ${t('wardPrefix')} ${formatLocaleNumber(user.wardNumber, locale, 0)}`
                  : user.municipalityName
                : t('notAvailable')}
            </span>
            <span>
              {t('fields.registered')}:{' '}
              {user.createdAt
                ? formatDate(user.createdAt, locale)
                : t('notAvailable')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.canEditWard ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<MapPin className="h-4 w-4" aria-hidden="true" />}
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
              leftIcon={<ShieldBan className="h-4 w-4" aria-hidden="true" />}
              onClick={() => onSelectRevoke(user)}
            >
              {t('actions.revoke')}
            </Button>
          ) : user.role === 'FARMER' || user.role === 'VENDOR' ? (
            <Button variant="outline" size="sm" disabled>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t('actions.cannotRevoke')}</span>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
