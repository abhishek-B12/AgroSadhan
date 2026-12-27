'use client';

import { Printer } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export function PrintVoucherButton() {
  const tVoucher = useTranslations('farmer.voucher');

  return (
    <Button
      type="button"
      variant="primary"
      size="lg"
      onClick={() => window.print()}
      leftIcon={<Printer className="h-4 w-4" aria-hidden="true" />}
    >
      {tVoucher('printButton')}
    </Button>
  );
}
