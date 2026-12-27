'use client';

import { TicketCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { createVoucherCodeSchema } from '@/lib/validation/officer';
import { Button, Card, CardContent, Field, Input } from '@/components/ui';

export interface VoucherLookupFormProps {
  initialCode: string;
  municipalityParam?: number;
}

export function VoucherLookupForm({
  initialCode,
  municipalityParam,
}: VoucherLookupFormProps) {
  const tVouchers = useTranslations('officer.vouchers');
  const pathname = usePathname();
  const router = useRouter();

  const [prevInitial, setPrevInitial] = useState(initialCode);
  const [codeInput, setCodeInput] = useState(initialCode);
  const [fieldError, setFieldError] = useState<string | null>(null);

  if (initialCode !== prevInitial) {
    setPrevInitial(initialCode);
    setCodeInput(initialCode);
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldError(null);
    const schema = createVoucherCodeSchema(tVouchers('formatError'));
    const parsed = schema.safeParse({ code: codeInput });
    if (!parsed.success) {
      setFieldError(
        parsed.error.issues[0]?.message || tVouchers('formatError'),
      );
      return;
    }

    const params = new URLSearchParams({ code: parsed.data.code });
    if (municipalityParam) {
      params.set('municipalityId', String(municipalityParam));
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-5">
          <form
            noValidate
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <Field
              id="officer-voucher-code"
              label={tVouchers('codeLabel')}
              hint={tVouchers('codeHint')}
              error={fieldError ?? undefined}
              className="flex-1"
            >
              <Input
                id="officer-voucher-code"
                type="text"
                hasError={Boolean(fieldError)}
                value={codeInput}
                onChange={(event) => {
                  setCodeInput(event.target.value);
                  if (fieldError) setFieldError(null);
                }}
                placeholder={tVouchers('codePlaceholder')}
              />
            </Field>

            <Button
              type="submit"
              size="md"
              className="shrink-0 sm:mb-6"
              leftIcon={<TicketCheck className="h-4 w-4" aria-hidden="true" />}
            >
              {tVouchers('checkButton')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
