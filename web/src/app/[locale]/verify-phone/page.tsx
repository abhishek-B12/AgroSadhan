import { VerifyPhoneForm } from '@/components/auth/verify-phone-form';
import { ScopedMessages } from '@/components/layout/scoped-messages';
import { isDemoModeEnabled } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function VerifyPhonePage() {
  const demoEnabled = isDemoModeEnabled();
  return (
    <ScopedMessages extra={['auth', 'validation']}>
      <VerifyPhoneForm demoEnabled={demoEnabled} />
    </ScopedMessages>
  );
}
