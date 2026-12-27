import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { OfficerSubnav } from '@/components/officer/officer-subnav';
import { pickClientMessages } from '@/i18n/scope-messages';
import { requireRole } from '@/lib/guards';

export default async function OfficerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [, messages] = await Promise.all([
    requireRole(['OFFICER', 'ADMIN'], '/officer'),
    getMessages(),
  ]);

  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, [
        'officer',
        'farmer',
        'notifications',
        'catalog',
        'validation',
      ])}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col lg:flex-row lg:gap-6 lg:px-6">
        <OfficerSubnav />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </NextIntlClientProvider>
  );
}
