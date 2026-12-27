'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { SessionUser } from '@/lib/types/session';
import { LanguageSwitch } from './language-switch';

export interface MobileNavDrawerProps {
  user: SessionUser | null;
  pathname: string;
  onClose: () => void;
  onSignOut: () => Promise<void>;
}

const LINKS = [
  { href: '/marketplace', key: 'marketplace' },
  { href: '/subsidies', key: 'subsidies' },
] as const;

export function MobileNavDrawer({
  user,
  pathname,
  onClose,
  onSignOut,
}: MobileNavDrawerProps) {
  const tNav = useTranslations('nav');
  const tDisplay = useTranslations('displaySettings');

  return (
    <div
      id="mobile-nav-drawer"
      className="border-t border-border bg-surface px-4 py-4 shadow-[var(--shadow-md)] lg:hidden"
    >
      <div className="flex flex-col gap-3">
        <nav aria-label={tNav('primaryLabel')} className="flex flex-col gap-1">
          {LINKS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  'inline-flex min-h-[44px] items-center rounded-[4px] px-2 text-base font-medium underline-offset-4',
                  active
                    ? 'text-primary underline'
                    : 'text-text hover:underline',
                )}
              >
                {tNav(item.key)}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-between border-t border-border pt-3">
          <LanguageSwitch />
          <button
            type="button"
            onClick={() => {
              onClose();
              window.dispatchEvent(new Event('ag-open-display-settings'));
            }}
            className="inline-flex min-h-[40px] items-center text-sm font-medium text-text-muted underline-offset-4 hover:text-text hover:underline"
          >
            {tDisplay('title')}
          </button>
        </div>

        <div className="border-t border-border pt-3">
          {user ? (
            <div className="flex flex-col gap-1.5">
              <p className="px-2 text-sm font-semibold text-text">{user.name}</p>
              <Link
                href="/account"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center px-2 text-sm text-text-muted hover:text-text hover:underline"
              >
                {tNav('account')}
              </Link>
              <Link
                href="/account/notifications"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center px-2 text-sm text-text-muted hover:text-text hover:underline"
              >
                {tNav('notifications')}
              </Link>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="mt-1 inline-flex min-h-[40px] items-center justify-center rounded-[4px] border border-danger/40 px-3 text-sm font-medium text-danger"
              >
                {tNav('signOut')}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                href="/login"
                onClick={onClose}
                className="inline-flex min-h-[42px] items-center justify-center rounded-[4px] border border-border px-3 text-sm font-medium text-text"
              >
                {tNav('signIn')}
              </Link>
              <Link
                href="/register"
                onClick={onClose}
                className="inline-flex min-h-[42px] items-center justify-center rounded-[4px] bg-primary px-3 text-sm font-medium text-primary-contrast"
              >
                {tNav('register')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
