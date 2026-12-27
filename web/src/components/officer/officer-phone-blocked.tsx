'use client';

import { PhoneOff, ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Card, CardContent } from '@/components/ui';

export interface OfficerPhoneBlockedNoticeProps {
  apiMessage?: string;
}

export function OfficerPhoneBlockedNotice({
  apiMessage,
}: OfficerPhoneBlockedNoticeProps) {
  const tBlocked = useTranslations('officer.phoneBlocked');

  return (
    <Card
      role="alert"
      className="border-warning/45 bg-warning-soft/50"
    >
      <CardContent className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning">
            <PhoneOff className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text">
              <ShieldAlert className="h-5 w-5 text-warning" aria-hidden="true" />
              <span>{tBlocked('title')}</span>
            </h2>
            <p className="text-sm text-text">{tBlocked('description')}</p>
            {apiMessage ? (
              <p className="text-xs text-text-muted">{apiMessage}</p>
            ) : null}
          </div>
        </div>

        <div>
          <Link
            href="/verify-phone"
            className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
          >
            {tBlocked('verifyAction')}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
