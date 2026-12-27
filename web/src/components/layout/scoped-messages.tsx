import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '@/i18n/scope-messages';

export async function ScopedMessages({
  extra,
  children,
}: {
  extra: ReadonlyArray<string>;
  children: ReactNode;
}) {
  const messages = await getMessages();
  return (
    <NextIntlClientProvider messages={pickClientMessages(messages, extra)}>
      {children}
    </NextIntlClientProvider>
  );
}
