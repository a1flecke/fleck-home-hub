export type AppShellRole = 'parent' | 'kid';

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
};

const HIDDEN_EXACT_PATHS = new Set(['/', '/display']);
const HIDDEN_PREFIXES = ['/sign-in', '/setup', '/onboarding', '/accept-invitation', '/display/pair'];

export function shouldShowAppShell(pathname: string): boolean {
  if (HIDDEN_EXACT_PATHS.has(pathname)) return false;
  return !HIDDEN_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function appShellNavItems(role: AppShellRole): AppShellNavItem[] {
  const shared: AppShellNavItem[] = [
    { href: '/dashboard', label: 'My Day' },
    { href: '/calendar', label: 'Family calendar' },
    { href: '/lists', label: 'Family lists' },
    { href: '/meals', label: 'Meals' },
    { href: '/groceries', label: 'Groceries' },
    { href: '/pinboard', label: 'Pinboard' }
  ];
  if (role === 'parent') {
    return [
      ...shared,
      { href: '/expenses', label: 'Expenses' },
      { href: '/chores/week', label: 'Chore week' },
      { href: '/display', label: 'Family display' },
      { href: '/settings', label: 'Settings' }
    ];
  }
  return [...shared, { href: '/settings', label: 'Settings' }];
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
