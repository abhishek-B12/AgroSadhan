'use client';

import { Menu, Search } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { OriginMenu } from '@/components/ui/origin-menu';
import { SmartHeader } from '@/components/ui/smart-header';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { logoutSession } from '@/lib/auth-client';
import { cn } from '@/lib/cn';
import type { SessionUser } from '@/lib/types/session';
import { LanguageSwitch } from './language-switch';

function roleHomeHref(role: SessionUser['role']): string {
  switch (role) {
    case 'FARMER':
      return '/farmer';
    case 'VENDOR':
      return '/vendor';
    case 'OFFICER':
      return '/officer';
    case 'ADMIN':
      return '/admin';
  }
}

const MobileNavDrawer = dynamic(
  () => import('./mobile-nav-drawer').then((m) => m.MobileNavDrawer),
  { ssr: false },
);

const SearchPaletteDialog = dynamic(
  () =>
    import('@/components/ui/search-palette-dialog').then(
      (m) => m.SearchPaletteDialog,
    ),
  { ssr: false },
);

export function AppHeader({ user }: { user: SessionUser | null }) {
  const tCommon = useTranslations('common');
  const tNav = useTranslations('nav');
  const tDisplay = useTranslations('displaySettings');
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let timer: number | undefined;
    const stop = () => {
      if (timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };
    const fetchCount = async () => {
      try {
        const res = await fetch('/api/proxy/notifications/unread-count', {
          cache: 'no-store',
        });
        if (res.status === 401) {
          stop();
          if (active) setUnreadCount(0);
          return;
        }
        if (!res.ok) return;
        const body = (await res.json()) as { data?: { unreadCount?: number } };
        if (active) {
          setUnreadCount(Number(body.data?.unreadCount ?? 0));
        }
      } catch {
        // ignore transient errors
      }
    };
    void fetchCount();
    timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void fetchCount();
    }, 30_000);
    const onUpdated = () => void fetchCount();
    window.addEventListener('ag-notifications-updated', onUpdated);
    return () => {
      active = false;
      stop();
      window.removeEventListener('ag-notifications-updated', onUpdated);
    };
  }, [user]);

  const navItems = [
    { href: '/marketplace', key: 'marketplace' },
    { href: '/subsidies', key: 'subsidies' },
  ] as const;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSignOut = async () => {
    try {
      await logoutSession();
    } catch {
      // Clear local route regardless
    }
    setDrawerOpen(false);
    router.refresh();
  };

  const userMenuItems = user
    ? [
        {
          id: 'user-home',
          label: tNav('consoleHome'),
          onSelect: () => router.push(roleHomeHref(user.role)),
        },
        {
          id: 'user-account',
          label: tNav('account'),
          onSelect: () => router.push('/account'),
        },
        {
          id: 'user-notif',
          label:
            unreadCount > 0
              ? `${tNav('notifications')} (${unreadCount})`
              : tNav('notifications'),
          onSelect: () => router.push('/account/notifications'),
        },
        {
          id: 'user-display',
          label: tDisplay('title'),
          onSelect: () =>
            window.dispatchEvent(new Event('ag-open-display-settings')),
        },
        {
          id: 'user-signout',
          label: tNav('signOut'),
          onSelect: handleSignOut,
          danger: true,
        },
      ]
    : [];

  return (
    <SmartHeader keepVisible={drawerOpen || searchOpen || menuOpen}>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            onPointerEnter={() => router.prefetch('/')}
            onTouchStart={() => router.prefetch('/')}
            className="font-display text-lg font-bold tracking-tight whitespace-nowrap text-text underline-offset-4 hover:underline"
          >
            {tCommon('brandName')}
          </Link>

          <nav
            aria-label={tNav('primaryLabel')}
            className="hidden items-center gap-5 lg:flex"
          >
            {navItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onPointerEnter={() => router.prefetch(item.href)}
                  onTouchStart={() => router.prefetch(item.href)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-[40px] items-center whitespace-nowrap text-sm underline-offset-4',
                    active
                      ? 'font-semibold text-primary underline'
                      : 'font-medium text-text-muted hover:text-text hover:underline',
                  )}
                >
                  {tNav(item.key)}
                </Link>
              );
            })}
          </nav>
        </div>

        <div
          data-testid="header-actions"
          className="flex shrink-0 items-center gap-2 sm:gap-3"
        >
          <button
            type="button"
            data-testid="header-search-trigger"
            data-shortcut-ready="true"
            aria-label={tCommon('search') === 'Search' ? 'Open search' : tCommon('search')}
            title={`${tCommon('search')} (Cmd+K)`}
            onClick={() => setSearchOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] text-text-muted hover:bg-surface-2 hover:text-text"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>

          <LanguageSwitch className="hidden lg:inline-flex" />

          {user ? (
            <div className="hidden lg:inline-flex">
              <OriginMenu
                triggerLabel={user.name}
                triggerPrefix={
                  unreadCount > 0 ? (
                    <span
                      data-testid="header-unread-dot"
                      aria-label={`${unreadCount} unread`}
                      className="h-2 w-2 shrink-0 rounded-full bg-danger"
                    />
                  ) : undefined
                }
                items={userMenuItems}
                align="end"
                onOpenChange={setMenuOpen}
                triggerClassName="border-0 bg-transparent px-2 text-sm font-medium text-text hover:bg-surface-2"
              />
            </div>
          ) : (
            <div className="hidden items-center gap-3 lg:flex">
              <Link
                href="/login"
                onPointerEnter={() => router.prefetch('/login')}
                onTouchStart={() => router.prefetch('/login')}
                className="inline-flex min-h-[40px] items-center whitespace-nowrap px-1 text-sm font-medium text-text underline-offset-4 hover:text-primary hover:underline"
              >
                {tNav('signIn')}
              </Link>
              <Link
                href="/register"
                onPointerEnter={() => router.prefetch('/register')}
                onTouchStart={() => router.prefetch('/register')}
                className="inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-[4px] bg-primary px-3.5 text-sm font-medium text-primary-contrast hover:bg-primary-hover"
              >
                {tNav('register')}
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={drawerOpen ? tCommon('closeMenu') : tCommon('openMenu')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] text-text hover:bg-surface-2 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {drawerOpen ? (
        <MobileNavDrawer
          user={user}
          pathname={pathname}
          onClose={() => setDrawerOpen(false)}
          onSignOut={handleSignOut}
        />
      ) : null}

      {searchOpen ? (
        <SearchPaletteDialog
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
        />
      ) : null}
    </SmartHeader>
  );
}
