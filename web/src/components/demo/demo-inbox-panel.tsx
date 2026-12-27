'use client';

import { Inbox, RefreshCw, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { queryDemoOutbox } from '@/lib/auth-client';
import { formatDate, normalizeDigits, type AppLocale } from '@/lib/formatters';
import type { DemoOutboxMessage } from '@/lib/types/session';
import { PHONE_REGEX } from '@/lib/validation/rules';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

const DEMO_PHONE_KEY = 'ag_demo_phone';
const DEMO_PHONE_EVENT = 'ag-demo-phone-change';

function readStoredPhone(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  try {
    return window.localStorage.getItem(DEMO_PHONE_KEY) || '';
  } catch {
    return '';
  }
}

function subscribePhone(onChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener(DEMO_PHONE_EVENT, onChange);
  return () => window.removeEventListener(DEMO_PHONE_EVENT, onChange);
}

export function DemoInboxPanel({
  enabled,
  defaultOpen = false,
}: {
  enabled: boolean;
  defaultOpen?: boolean;
}) {
  const tDemo = useTranslations('demo');
  const tCommon = useTranslations('common');
  const locale = useLocale() as AppLocale;

  const storedPhone = useSyncExternalStore(
    subscribePhone,
    readStoredPhone,
    () => '',
  );

  const [open, setOpen] = useState(defaultOpen);
  const [draftPhone, setDraftPhone] = useState<string | null>(null);
  const [messages, setMessages] = useState<DemoOutboxMessage[]>([]);
  const [demoOff, setDemoOff] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const phoneInput = draftPhone ?? storedPhone;
  const activeDigits = normalizeDigits(phoneInput.trim());

  const savePhone = useCallback((value: string) => {
    const normalized = normalizeDigits(value);
    setDraftPhone(value);
    try {
      window.localStorage.setItem(DEMO_PHONE_KEY, normalized);
      window.dispatchEvent(new Event(DEMO_PHONE_EVENT));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const fetchOutbox = useCallback(
    async (digits: string) => {
      if (!PHONE_REGEX.test(digits)) {
        return;
      }

      setLoading(true);
      const result = await queryDemoOutbox(
        digits,
        tDemo('invalidPhone'),
        tDemo('demoOff'),
      );
      setDemoOff(result.demoOff);
      setMessages(result.messages);
      setErrorMsg(result.errorMsg);
      setLoading(false);
    },
    [tDemo],
  );

  useEffect(() => {
    if (!enabled || !open || !PHONE_REGEX.test(activeDigits)) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      const result = await queryDemoOutbox(
        activeDigits,
        tDemo('invalidPhone'),
        tDemo('demoOff'),
      );
      if (cancelled) {
        return;
      }
      setDemoOff(result.demoOff);
      setMessages(result.messages);
      setErrorMsg(result.errorMsg);
    };

    void poll();
    const intervalId = window.setInterval(() => {
      void poll();
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [enabled, open, activeDigits, tDemo]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handleOpenEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ phone?: string }>).detail;
      const candidatePhone =
        typeof detail?.phone === 'string'
          ? normalizeDigits(detail.phone.trim())
          : '';
      setOpen(true);
      if (candidatePhone) {
        savePhone(candidatePhone);
        if (PHONE_REGEX.test(candidatePhone)) {
          void fetchOutbox(candidatePhone);
        }
      }
    };

    window.addEventListener('ag:demo-inbox-open', handleOpenEvent);
    return () => {
      window.removeEventListener('ag:demo-inbox-open', handleOpenEvent);
    };
  }, [enabled, fetchOutbox, savePhone]);

  if (!enabled) {
    return null;
  }

  return (
    <div data-print-hide className="fixed bottom-4 left-4 z-40 print:hidden">
      {!open ? (
        <Button
          variant="primary"
          onClick={() => setOpen(true)}
          leftIcon={<Inbox className="h-4 w-4" aria-hidden="true" />}
        >
          {tDemo('buttonLabel')}
        </Button>
      ) : (
        <section
          aria-label={tDemo('title')}
          className="w-[min(24rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface text-text shadow-md"
        >
          <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-text">{tDemo('title')}</h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={tCommon('close')}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex flex-col gap-3 p-4">
            <p className="rounded-sm bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent">
              {tDemo('simulatedNotice')}
            </p>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (PHONE_REGEX.test(activeDigits)) {
                  void fetchOutbox(activeDigits);
                } else {
                  setErrorMsg(tDemo('invalidPhone'));
                }
              }}
              className="flex flex-col gap-2"
            >
              <Field
                label={tDemo('phoneLabel')}
                hint={tDemo('pollingNote')}
                error={errorMsg || undefined}
              >
                <Input
                  type="tel"
                  inputMode="numeric"
                  placeholder={tDemo('phonePlaceholder')}
                  value={phoneInput}
                  onChange={(event) => savePhone(event.target.value)}
                />
              </Field>

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  size="sm"
                  variant="secondary"
                  loading={loading}
                  leftIcon={
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  }
                >
                  {tDemo('loadMessages')}
                </Button>
              </div>
            </form>

            {demoOff ? (
              <p className="rounded-md border border-border bg-surface-2 p-3 text-xs text-text-muted">
                {tDemo('demoOff')}
              </p>
            ) : messages.length === 0 ? (
              <p className="rounded-md border border-border bg-surface-2 p-3 text-xs text-text-muted">
                {tDemo('empty')}
              </p>
            ) : (
              <ul className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-1">
                {messages.map((item, idx) => {
                  const otpMatch = item.text.match(/\b(\d{6})\b/);
                  return (
                    <li
                      key={`${item.createdAt}-${idx}`}
                      className="rounded-md border border-border bg-surface-2 p-2.5 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <Badge variant="info">{item.templateKey}</Badge>
                        <span className="text-text-muted">
                          {formatDate(item.createdAt, locale, {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="break-words text-sm text-text">{item.text}</p>
                      {otpMatch?.[1] ? (
                        <div className="mt-2 flex items-center justify-end">
                          <CopyButton value={otpMatch[1]} label={otpMatch[1]} />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
