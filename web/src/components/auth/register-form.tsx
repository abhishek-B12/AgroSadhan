'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LiquidTabs } from '@/components/ui/liquid-tabs';
import { AuthShell, type AuthErrorSummary } from './auth-shell';
import { FarmerRegisterForm } from './farmer-register-form';
import { VendorRegisterForm } from './vendor-register-form';

export function RegisterForm({
  defaultTab = 'farmer',
}: {
  defaultTab?: string;
}) {
  const tReg = useTranslations('auth.register');
  const [errorSummary, setErrorSummary] = useState<AuthErrorSummary | null>(
    null,
  );
  const [errorTrigger, setErrorTrigger] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleErrorSummary = (summary: AuthErrorSummary | null) => {
    setErrorSummary(summary);
    if (summary) {
      setErrorTrigger((prev) => prev + 1);
    }
  };

  return (
    <AuthShell
      title={tReg('title')}
      subtitle={tReg('subtitle')}
      maxWidth="lg"
      autoFocusSummary={false}
      errorSummary={errorSummary}
      errorTrigger={errorTrigger}
      statusBanner={
        statusMessage ? { variant: 'info', message: statusMessage } : null
      }
      footerLinks={[
        { href: '/login', label: tReg('haveAccountLink') },
        { href: '/verify-phone', label: tReg('verifyLink') },
        { href: '/register/officer', label: tReg('officerLink') },
      ]}
    >
      <LiquidTabs
        defaultTabId={defaultTab === 'vendor' ? 'vendor' : 'farmer'}
        ariaLabel={tReg('title')}
        items={[
          {
            id: 'farmer',
            label: tReg('farmerTab'),
            content: (
              <FarmerRegisterForm
                onErrorSummary={handleErrorSummary}
                onStatusMessage={setStatusMessage}
              />
            ),
          },
          {
            id: 'vendor',
            label: tReg('vendorTab'),
            content: (
              <VendorRegisterForm
                onErrorSummary={handleErrorSummary}
                onStatusMessage={setStatusMessage}
              />
            ),
          },
        ]}
      />
    </AuthShell>
  );
}
