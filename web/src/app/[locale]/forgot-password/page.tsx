import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { ScopedMessages } from '@/components/layout/scoped-messages';

export default function ForgotPasswordPage() {
  return (
    <ScopedMessages extra={['auth', 'validation']}>
      <ForgotPasswordForm />
    </ScopedMessages>
  );
}
