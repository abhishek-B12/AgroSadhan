'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export function LanguageSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const tCommon = useTranslations('common');

  const isNepali = locale === 'ne';
  const nextLocale = isNepali ? 'en' : 'ne';
  const nextLabel = isNepali ? 'EN' : 'नेपाली';

  return (
    <Link
      href={pathname}
      locale={nextLocale}
      lang={nextLocale}
      aria-label={tCommon('languageLabel') + ': ' + nextLabel}
      data-testid="language-toggle"
      style={
        !isNepali
          ? {
              fontFamily:
                'var(--font-noto-lang-label), var(--font-noto-devanagari), var(--font-app-sans)',
            }
          : undefined
      }
      className={cn(
        'inline-flex min-h-[40px] items-center whitespace-nowrap px-1.5 text-sm font-medium text-text-muted underline-offset-4 hover:text-text hover:underline',
        className,
      )}
    >
      {nextLabel}
    </Link>
  );
}
