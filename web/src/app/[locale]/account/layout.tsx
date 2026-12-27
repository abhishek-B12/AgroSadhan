import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '@/i18n/scope-messages';

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const messages = await getMessages();

  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, [
        'account',
        'documents',
        'notifications',
        'auth',
        'validation',
      ])}
    >
      {children}
    </NextIntlClientProvider>
  );
}
