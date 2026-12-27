'use client';

import { useTranslations } from 'next-intl';
import { ConsoleRailNav } from '@/components/ui/console-shell';
import { usePathname } from '@/i18n/navigation';

const ADMIN_SUBNAV_ITEMS = [
  { key: 'overview', href: '/admin' },
  { key: 'users', href: '/admin/users' },
  { key: 'officers', href: '/admin/officers' },
  { key: 'vendors', href: '/admin/vendors' },
  { key: 'categories', href: '/admin/categories' },
  { key: 'moderation', href: '/admin/moderation' },
] as const;

function isAdminNavActive(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminSubnav() {
  const tNav = useTranslations('admin.subnav');
  const pathname = usePathname();

  return (
    <ConsoleRailNav
      ariaLabel={tNav('ariaLabel')}
      items={ADMIN_SUBNAV_ITEMS.map(({ key, href }) => ({
        key,
        href,
        label: tNav(key),
        active: isAdminNavActive(pathname, href),
      }))}
      footerLink={{ href: '/officer', label: tNav('officerConsole') }}
    />
  );
}
