import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { FarmerSubnav } from '@/components/farmer/farmer-subnav';
import { pickClientMessages } from '@/i18n/scope-messages';
import { requireRole } from '@/lib/guards';

export default async function FarmerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [, messages] = await Promise.all([
    requireRole(['FARMER'], '/farmer'),
    getMessages(),
  ]);

  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, [
        'farmer',
        'documents',
        'notifications',
        'auth',
        'validation',
      ])}
    >
      <FarmerSubnav />
      {children}
    </NextIntlClientProvider>
  );
}
