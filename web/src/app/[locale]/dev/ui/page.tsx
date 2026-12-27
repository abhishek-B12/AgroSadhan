import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { UiGalleryShell } from '@/components/dev/ui-gallery-shell';
import { pickClientMessages } from '@/i18n/scope-messages';
import type { AppLocale } from '@/lib/formatters';

export const dynamic = 'force-dynamic';

export default async function DevUiGalleryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  const [{ locale }, messages] = await Promise.all([params, getMessages()]);
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';

  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, ['designKit', 'validation'])}
    >
      <UiGalleryShell locale={appLocale} />
    </NextIntlClientProvider>
  );
}
