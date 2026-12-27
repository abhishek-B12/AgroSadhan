'use client';

import { Inbox } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DEMO_INBOX_OPEN_EVENT } from '@/lib/validation/auth';
import { Button } from '@/components/ui';

export interface DemoInboxHintProps {
  demoEnabled: boolean;
  phone: string;
}

export function DemoInboxHint({ demoEnabled, phone }: DemoInboxHintProps) {
  const tAuth = useTranslations('auth');

  if (!demoEnabled) {
    return null;
  }

  const handleOpen = () => {
    window.dispatchEvent(
      new CustomEvent<{ phone?: string }>(DEMO_INBOX_OPEN_EVENT, {
        detail: { phone },
      }),
    );
  };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-accent/35 bg-accent-soft/45 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-text">{tAuth('demoHint')}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleOpen}
        leftIcon={<Inbox className="h-4 w-4" aria-hidden="true" />}
        className="shrink-0 bg-surface"
      >
        {tAuth('openDemoInbox')}
      </Button>
    </div>
  );
}
