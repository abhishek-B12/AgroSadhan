import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { formatDate, type AppLocale } from '@/lib/formatters';
import type { DocumentOwnerRole } from '@/lib/types/farmer';
import type { VerificationStatus } from '@/lib/types/session';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  verificationStatusKey,
  verificationStatusVariant,
} from '@/components/farmer/status-badges';

export interface VerificationCardProps {
  role: DocumentOwnerRole;
  status: VerificationStatus;
  isPhoneVerified: boolean;
  verificationNotes?: string | null;
  verifiedAt?: string | null;
  locale: AppLocale;
  documentsHref?: string;
}

export async function VerificationCard({
  role,
  status,
  isPhoneVerified,
  verificationNotes,
  verifiedAt,
  locale,
  documentsHref,
}: VerificationCardProps) {
  const tVerif = await getTranslations('documents.verification');

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-text">{tVerif('heading')}</h2>
          <Badge variant={verificationStatusVariant(status)}>
            {tVerif(`statuses.${verificationStatusKey(status)}`)}
          </Badge>
        </div>

        <p className="text-sm text-text-muted">
          {tVerif(`nextSteps.${role}.${status}`)}
        </p>

        {verificationNotes ? (
          <div className="rounded-md border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-text">
            <p className="font-semibold text-text">
              {tVerif('officerNoteLabel')}
            </p>
            <p className="mt-0.5 text-text-muted">{verificationNotes}</p>
          </div>
        ) : null}

        {documentsHref && status !== 'VERIFIED' ? (
          <div>
            <Link
              href={documentsHref}
              className="inline-flex min-h-[48px] items-center rounded-md border border-border bg-surface-2 px-3.5 text-sm font-semibold text-primary hover:border-primary"
            >
              {tVerif(`documentsAction.${role}`)}
            </Link>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-text-muted">
              {tVerif('phoneStatusLabel')}:
            </span>
            <Badge variant={isPhoneVerified ? 'success' : 'warning'}>
              {isPhoneVerified
                ? tVerif('phoneVerified')
                : tVerif('phoneUnverified')}
            </Badge>
          </div>
          {verifiedAt ? (
            <span className="text-xs text-text-muted">
              {tVerif('reviewedAt', {
                date: formatDate(verifiedAt, locale),
              })}
            </span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
