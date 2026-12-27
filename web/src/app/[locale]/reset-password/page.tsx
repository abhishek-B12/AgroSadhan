import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { ScopedMessages } from '@/components/layout/scoped-messages';
import { isDemoModeEnabled } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function ResetPasswordPage() {
  const demoEnabled = isDemoModeEnabled();
  return (
    <ScopedMessages extra={['auth', 'validation']}>
      <ResetPasswordForm demoEnabled={demoEnabled} />
    </ScopedMessages>
  );
}
