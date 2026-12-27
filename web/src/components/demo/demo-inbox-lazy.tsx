'use client';

import { Inbox } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

const LazyDemoInboxPanel = lazy(() =>
  import('./demo-inbox-panel').then((m) => ({ default: m.DemoInboxPanel })),
);

export function DemoInboxLazy({ enabled }: { enabled: boolean }) {
  const tDemo = useTranslations('demo');
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (!enabled || activated) return;
    const onOpenEvent = () => setActivated(true);
    window.addEventListener('ag:demo-inbox-open', onOpenEvent);
    return () => window.removeEventListener('ag:demo-inbox-open', onOpenEvent);
  }, [activated, enabled]);

  if (!enabled) return null;

  if (!activated) {
    return (
      <div data-print-hide className="fixed bottom-4 left-4 z-40 print:hidden">
        <Button
          variant="primary"
          onClick={() => setActivated(true)}
          leftIcon={<Inbox className="h-4 w-4" aria-hidden="true" />}
        >
          {tDemo('buttonLabel')}
        </Button>
      </div>
    );
  }

  return (
    <Suspense fallback={null}>
      <LazyDemoInboxPanel enabled defaultOpen />
    </Suspense>
  );
}
