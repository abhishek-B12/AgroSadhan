import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { VendorSubnav } from '@/components/vendor/vendor-subnav';
import { pickClientMessages } from '@/i18n/scope-messages';
import { requireRole } from '@/lib/guards';

export default async function VendorLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [, messages] = await Promise.all([
    requireRole(['VENDOR'], '/vendor'),
    getMessages(),
  ]);

  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, [
        'vendor',
        'documents',
        'notifications',
        'catalog',
        'validation',
      ])}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col lg:flex-row lg:gap-6 lg:px-6">
        <VendorSubnav />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </NextIntlClientProvider>
  );
}
