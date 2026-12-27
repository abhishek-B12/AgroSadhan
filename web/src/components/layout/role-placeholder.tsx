import { ShieldCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { SessionUser } from '@/lib/types/session';

export type PortalKey = 'farmer' | 'vendor' | 'officer' | 'admin' | 'account';

export async function RolePlaceholderView({
  portalKey,
  user,
}: {
  portalKey: PortalKey;
  user: SessionUser;
}) {
  const tPortals = await getTranslations('portals');

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-primary/10 text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-text">
                  {tPortals(`${portalKey}.title`)}
                </h1>
                <p className="text-sm text-text-muted">
                  {tPortals(`${portalKey}.description`)}
                </p>
              </div>
            </div>
            <Badge variant="info">{user.role}</Badge>
          </div>

          <div className="rounded-md border border-border bg-surface-2 px-4 py-3 text-sm text-text">
            <span className="font-medium text-text-muted">
              {tPortals('signedInAs')}:{' '}
            </span>
            <span className="font-semibold text-text">{user.name}</span>
          </div>

          <p className="text-sm text-text-muted">
            {tPortals('placeholderNote')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
