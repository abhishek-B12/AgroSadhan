import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { ToastProvider } from '@/components/ui/toast';
import { AppFooter } from '@/components/layout/app-footer';
import { AppHeader } from '@/components/layout/app-header';
import { DemoInboxLazy } from '@/components/demo/demo-inbox-lazy';
import { PrepaintSync } from '@/components/layout/prepaint-sync';
import {
  fraunces,
  notoDevanagariLocal,
  notoLangLabel,
  publicSans,
  sura,
} from '@/fonts/loaders';
import { getLocaleFontPreloadHrefs } from '@/fonts/ne-heading-preload';
import { routing } from '@/i18n/routing';
import { pickClientMessages } from '@/i18n/scope-messages';
import { isDemoModeEnabled } from '@/lib/env';
import { getSession } from '@/lib/session';
import '../globals.css';

export const metadata: Metadata = {
  title: 'AgroSadhan | Utility Marketplace & Subsidy Portal',
  description:
    "Nepal's integrated agricultural utility marketplace and municipal subsidy portal.",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  for (const href of getLocaleFontPreloadHrefs(locale)) {
    preload(href, {
      as: 'font',
      type: 'font/woff2',
      crossOrigin: 'anonymous',
    });
  }

  const [cookieStore, messages, session, tCommon] = await Promise.all([
    cookies(),
    getMessages(),
    getSession(),
    getTranslations('common'),
  ]);

  const themeCookie = cookieStore.get('ag_theme')?.value;
  const themeClass =
    themeCookie === 'dark' ? 'dark' : themeCookie === 'light' ? 'light' : '';
  const motionCookie = cookieStore.get('ag_motion')?.value;
  const initialMotion =
    motionCookie === 'full' || motionCookie === 'reduced' || motionCookie === 'lite'
      ? motionCookie
      : undefined;

  const fontClasses =
    locale === 'ne'
      ? `${publicSans.variable} ${sura.variable} ${notoDevanagariLocal.variable}`
      : `${fraunces.variable} ${publicSans.variable} ${notoLangLabel.variable}`;
  const demoEnabled = isDemoModeEnabled();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      data-motion={initialMotion}
      className={`${fontClasses} ${themeClass}`.trim()}
    >
      <body className="flex min-h-screen flex-col bg-bg text-text antialiased">
        <PrepaintSync initialMotion={initialMotion}>
          <NextIntlClientProvider messages={pickClientMessages(messages)}>
            <ToastProvider>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-contrast focus:shadow-md"
              >
                {tCommon('skipToContent')}
              </a>

              <AppHeader user={session} />

              <main id="main-content" tabIndex={-1} className="flex-1">
                {children}
              </main>

              <AppFooter />
              <DemoInboxLazy enabled={demoEnabled} />
            </ToastProvider>
          </NextIntlClientProvider>
        </PrepaintSync>
      </body>
    </html>
  );
}
