import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/login-form';
import { ScopedMessages } from '@/components/layout/scoped-messages';
import { safeNextPath } from '@/lib/safe-next';
import { getSession } from '@/lib/session';

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; reset?: string }>;
}) {
  const [{ locale }, query, session] = await Promise.all([
    params,
    searchParams,
    getSession(),
  ]);

  if (session) {
    redirect(safeNextPath(query.next, locale, session.role));
  }

  return (
    <ScopedMessages extra={['auth', 'validation']}>
      <LoginForm
        rawNext={typeof query.next === 'string' ? query.next : undefined}
        resetSuccess={query.reset === '1'}
      />
    </ScopedMessages>
  );
}
