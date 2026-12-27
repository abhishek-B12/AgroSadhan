'use client';

import { Bell, ClipboardList, FileText, LayoutDashboard } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { LiquidNav, type LiquidNavItem } from '@/components/ui/liquid-nav';

const SUBNAV_ITEMS = [
  { key: 'overview', href: '/farmer', Icon: LayoutDashboard },
  { key: 'documents', href: '/farmer/documents', Icon: FileText },
  { key: 'claims', href: '/farmer/claims', Icon: ClipboardList },
  { key: 'notifications', href: '/account/notifications', Icon: Bell },
] as const;

function isSubnavItemActive(pathname: string, href: string): boolean {
  if (href === '/farmer') {
    return pathname === '/farmer';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function FarmerSubnav() {
  const tNav = useTranslations('farmer.subnav');
  const pathname = usePathname();

  const items: LiquidNavItem[] = SUBNAV_ITEMS.map(({ key, href, Icon }) => ({
    key,
    href,
    label: tNav(key),
    active: isSubnavItemActive(pathname, href),
    icon: <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />,
  }));

  return (
    <div
      data-print-hide
      className="border-b border-border bg-surface/95 print:hidden"
    >
      <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
        <LiquidNav
          items={items}
          ariaLabel={tNav('ariaLabel')}
          itemClassName="min-h-[48px]"
        />
      </div>
    </div>
  );
}
