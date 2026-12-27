import type { UserRole } from './types/session';

export type NavLabelKey =
  | 'marketplace'
  | 'subsidies'
  | 'myClaims'
  | 'notifications'
  | 'myProducts'
  | 'dashboard'
  | 'claims'
  | 'userReview'
  | 'verifications'
  | 'schemes'
  | 'vouchers'
  | 'users'
  | 'officers'
  | 'vendors'
  | 'categories'
  | 'moderation'
  | 'products';

export interface NavItem {
  key: NavLabelKey;
  href: string;
}

const GUEST_NAV: NavItem[] = [
  { key: 'marketplace', href: '/marketplace' },
  { key: 'subsidies', href: '/subsidies' },
];

const OFFICER_NAV: NavItem[] = [
  { key: 'dashboard', href: '/officer' },
  { key: 'claims', href: '/officer/claims' },
  { key: 'verifications', href: '/officer/verifications' },
  { key: 'schemes', href: '/officer/schemes' },
  { key: 'vouchers', href: '/officer/vouchers' },
];

const ADMIN_NAV: NavItem[] = [
  { key: 'dashboard', href: '/admin' },
  { key: 'users', href: '/admin/users' },
  { key: 'officers', href: '/admin/officers' },
  { key: 'vendors', href: '/admin/vendors' },
  { key: 'categories', href: '/admin/categories' },
  { key: 'moderation', href: '/admin/moderation' },
];

const ROLE_NAV_MAP: Record<UserRole, NavItem[]> = {
  FARMER: [
    { key: 'marketplace', href: '/marketplace' },
    { key: 'subsidies', href: '/subsidies' },
    { key: 'myClaims', href: '/farmer/claims' },
    { key: 'notifications', href: '/account/notifications' },
  ],
  VENDOR: [
    { key: 'dashboard', href: '/vendor' },
    { key: 'myProducts', href: '/vendor/products' },
    { key: 'notifications', href: '/account/notifications' },
  ],
  OFFICER: OFFICER_NAV,
  ADMIN: ADMIN_NAV,
};

export function getNavItemsForRole(role?: UserRole | null): NavItem[] {
  if (!role) {
    return GUEST_NAV;
  }
  return ROLE_NAV_MAP[role] ?? GUEST_NAV;
}
