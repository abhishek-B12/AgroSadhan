'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { ConsoleRailNav } from '@/components/ui/console-shell';
import { usePathname } from '@/i18n/navigation';

const OFFICER_SUBNAV_ITEMS = [
  { key: 'overview', href: '/officer' },
  { key: 'claims', href: '/officer/claims' },
  { key: 'verifications', href: '/officer/verifications' },
  { key: 'schemes', href: '/officer/schemes' },
  { key: 'vouchers', href: '/officer/vouchers' },
] as const;

function isOfficerNavActive(pathname: string, href: string): boolean {
  if (href === '/officer') return pathname === '/officer';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function OfficerSubnavInner() {
  const tNav = useTranslations('officer.subnav');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const munParam = searchParams.get('municipalityId');
  const validMun = munParam && /^\d+$/.test(munParam) ? munParam : null;

  return (
    <ConsoleRailNav
      ariaLabel={tNav('ariaLabel')}
      items={OFFICER_SUBNAV_ITEMS.map(({ key, href }) => ({
        key,
        href: validMun ? `${href}?municipalityId=${validMun}` : href,
        label: tNav(key),
        active: isOfficerNavActive(pathname, href),
      }))}
    />
  );
}

export function OfficerSubnav() {
  return (
    <Suspense fallback={<div className="h-12 border-b border-border lg:h-auto lg:w-52 lg:border-b-0 lg:border-r" />}>
      <OfficerSubnavInner />
    </Suspense>
  );
}
