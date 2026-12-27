import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AdminSubnav } from '@/components/admin/admin-subnav';
import { pickClientMessages } from '@/i18n/scope-messages';
import { requireRole } from '@/lib/guards';

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [, messages] = await Promise.all([
    requireRole(['ADMIN'], '/admin'),
    getMessages(),
  ]);

  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, [
        'admin',
        'officer',
        'farmer',
        'vendor',
        'documents',
        'notifications',
        'catalog',
        'validation',
      ])}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col lg:flex-row lg:gap-6 lg:px-6">
        <AdminSubnav />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </NextIntlClientProvider>
  );
}
