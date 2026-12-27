import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { DisplaySettingsTrigger } from './display-settings';

export async function AppFooter() {
  const tCommon = await getTranslations('common');
  const tFooter = await getTranslations('footer');
  const tNav = await getTranslations('nav');
  const year = new Date().getFullYear();

  return (
    <footer
      data-print-hide
      className="mt-auto border-t border-border bg-bg text-text print:hidden"
    >
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-1.5">
            <p className="font-display text-base font-bold text-text">
              {tCommon('brandName')}
            </p>
            <p className="text-sm text-text-muted">{tFooter('aboutText')}</p>
          </div>

          <div className="flex flex-col gap-1 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
              {tNav('primaryLabel')}
            </p>
            <Link
              href="/marketplace"
              className="inline-flex min-h-[36px] items-center text-text-muted underline-offset-4 hover:text-text hover:underline"
            >
              {tNav('marketplace')}
            </Link>
            <Link
              href="/subsidies"
              className="inline-flex min-h-[36px] items-center text-text-muted underline-offset-4 hover:text-text hover:underline"
            >
              {tNav('subsidies')}
            </Link>
            <DisplaySettingsTrigger />
          </div>

          <div className="space-y-1 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
              {tFooter('helplineTitle')}
            </p>
            <p className="font-mono text-base font-semibold tabular-nums text-text">
              {tFooter('helplineNumber')}
            </p>
            <p className="text-xs text-text-muted">{tFooter('helplineHours')}</p>
            <p className="text-xs text-text-muted">{tFooter('helplineAddress')}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-2 border-t border-border pt-4 text-xs text-text-muted sm:flex-row">
          <p>{tFooter('copyright', { year })}</p>
          <p>{tFooter('builtFor')}</p>
        </div>
      </div>
    </footer>
  );
}
