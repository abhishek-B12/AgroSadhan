import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { StyleguideShowcase } from '@/components/styleguide/styleguide-showcase';
import { pickClientMessages } from '@/i18n/scope-messages';

export const dynamic = 'force-dynamic';

export default async function StyleguidePage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  const messages = await getMessages();

  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, ['styleguide', 'validation'])}
    >
      <StyleguideShowcase />
    </NextIntlClientProvider>
  );
}
