import type { IconName } from '../ui/icons';

export type AppShellRole = 'parent' | 'kid';
export type AppShellGroup = 'daily' | 'household';

export type AppShellRoute =
  | '/dashboard'
  | '/calendar'
  | '/lists'
  | '/meals'
  | '/groceries'
  | '/pinboard'
  | '/expenses'
  | '/chores/week'
  | '/display'
  | '/settings';

export type AppShellNavItem = {
  href: AppShellRoute;
  label: string;
  icon: IconName;
  group: AppShellGroup;
};

const HIDDEN_EXACT_PATHS = new Set(['/', '/display']);
const HIDDEN_PREFIXES = ['/sign-in', '/setup', '/onboarding', '/accept-invitation', '/display/pair'];

export function shouldShowAppShell(pathname: string): boolean {
  if (HIDDEN_EXACT_PATHS.has(pathname)) return false;
  return !HIDDEN_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function appShellNavItems(role: AppShellRole): AppShellNavItem[] {
  const shared: AppShellNavItem[] = [
    { href: '/dashboard', label: 'My Day', icon: 'sun', group: 'daily' },
    { href: '/calendar', label: 'Family calendar', icon: 'calendar', group: 'daily' },
    { href: '/lists', label: 'Family lists', icon: 'list-checks', group: 'daily' },
    { href: '/meals', label: 'Meals', icon: 'utensils', group: 'daily' },
    { href: '/groceries', label: 'Groceries', icon: 'shopping-bag', group: 'daily' },
    { href: '/pinboard', label: 'Pinboard', icon: 'pin', group: 'daily' }
  ];
  if (role === 'parent') {
    return [
      ...shared,
      { href: '/expenses', label: 'Expenses', icon: 'wallet', group: 'household' },
      { href: '/chores/week', label: 'Chore week', icon: 'check-circle', group: 'household' },
      { href: '/display', label: 'Family display', icon: 'tv', group: 'household' },
      { href: '/settings', label: 'Settings', icon: 'settings', group: 'household' }
    ];
  }
  return [...shared, { href: '/settings', label: 'Settings', icon: 'settings', group: 'household' }];
}

export function memberInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isNavItemActive(href: AppShellRoute, pathname: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard';
  if (href === '/chores/week') {
    return pathname.startsWith('/chores') || pathname === '/verify' || pathname.startsWith('/verify/');
  }
  if (href === '/settings') {
    return pathname === '/settings' || pathname.startsWith('/settings/') || pathname === '/display/settings' || pathname.startsWith('/display/settings/');
  }
  if (href === '/display') {
    return pathname === '/display';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
