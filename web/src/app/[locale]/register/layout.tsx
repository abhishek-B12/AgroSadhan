import type { ReactNode } from 'react';
import { ScopedMessages } from '@/components/layout/scoped-messages';

export default function RegisterLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ScopedMessages extra={['auth', 'validation']}>{children}</ScopedMessages>
  );
}
