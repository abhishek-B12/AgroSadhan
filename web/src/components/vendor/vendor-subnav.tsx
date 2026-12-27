'use client';

import { useTranslations } from 'next-intl';
import { ConsoleRailNav } from '@/components/ui/console-shell';
import { usePathname } from '@/i18n/navigation';

const VENDOR_SUBNAV_ITEMS = [
  { key: 'overview', href: '/vendor' },
  { key: 'products', href: '/vendor/products' },
  { key: 'documents', href: '/vendor/documents' },
  { key: 'profile', href: '/vendor/profile' },
] as const;

function isVendorNavActive(pathname: string, href: string): boolean {
  if (href === '/vendor') return pathname === '/vendor';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function VendorSubnav() {
  const tNav = useTranslations('vendor.subnav');
  const pathname = usePathname();

  return (
    <ConsoleRailNav
      ariaLabel={tNav('ariaLabel')}
      items={VENDOR_SUBNAV_ITEMS.map(({ key, href }) => ({
        key,
        href,
        label: tNav(key),
        active: isVendorNavActive(pathname, href),
      }))}
    />
  );
}
