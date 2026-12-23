import { describe, expect, it } from 'vitest';
import {
  appShellNavItems,
  isNavItemActive,
  memberInitials,
  shouldShowAppShell
} from '../src/lib/navigation/app-shell';
import { ICON_NAMES } from '../src/lib/ui/icons';

describe('appShell navigation helpers', () => {
  it('hides the app shell on public, auth, onboarding, and full-screen display routes', () => {
    for (const path of ['/', '/sign-in', '/sign-in/child', '/setup', '/onboarding', '/accept-invitation', '/display', '/display/pair']) {
      expect(shouldShowAppShell(path), `expected hidden on ${path}`).toBe(false);
    }
  });

  it('shows the app shell on authenticated household routes including settings and display settings', () => {
    for (const path of [
      '/dashboard',
      '/calendar',
      '/calendar/import',
      '/lists',
      '/lists/abc',
      '/meals',
      '/meals/shop',
      '/groceries',
      '/groceries/bulk',
      '/expenses',
      '/chores/week',
      '/chores/series',
      '/chores/history',
      '/verify',
      '/earnings/kid-1',
      '/settings',
      '/settings/household',
      '/settings/children',
      '/settings/displays',
      '/settings/sessions',
      '/display/settings'
    ]) {
      expect(shouldShowAppShell(path), `expected visible on ${path}`).toBe(true);
    }
  });

  it('exposes parent-only destinations only to parents and keeps kid navigation focused', () => {
    const parentItems = appShellNavItems('parent').map(item => item.label);
    const kidItems = appShellNavItems('kid').map(item => item.label);

    expect(parentItems).toEqual([
      'My Day',
      'Family calendar',
      'Family lists',
      'Meals',
      'Groceries',
      'Pinboard',
      'Expenses',
      'Chore week',
      'Family display',
      'Settings'
    ]);
    expect(kidItems).toEqual([
      'My Day',
      'Family calendar',
      'Family lists',
      'Meals',
      'Groceries',
      'Pinboard',
      'Settings'
    ]);
    expect(kidItems).not.toContain('Expenses');
    expect(kidItems).not.toContain('Chore week');
    expect(kidItems).not.toContain('Family display');
  });

  it('assigns a valid UI icon and visual navigation group to every destination', () => {
    const validIcons = new Set<string>(ICON_NAMES);
    for (const role of ['parent', 'kid'] as const) {
      const items = appShellNavItems(role);
      for (const item of items) {
        expect(validIcons.has(item.icon), `invalid icon ${item.icon} for ${item.label}`).toBe(true);
        expect(['daily', 'household']).toContain(item.group);
      }
      expect(items.filter(item => item.group === 'daily').map(item => item.href)).toEqual([
        '/dashboard',
        '/calendar',
        '/lists',
        '/meals',
        '/groceries',
        '/pinboard'
      ]);
      expect(items.at(-1)?.group).toBe('household');
    }
  });

  it('formats compact avatar initials from household member names', () => {
    expect(memberInitials('Sample Parent')).toBe('SP');
    expect(memberInitials('Maya')).toBe('M');
    expect(memberInitials('  alex   jordan  lee ')).toBe('AL');
    expect(memberInitials('   ')).toBe('?');
  });

  it('matches active navigation items across nested routes', () => {
    expect(isNavItemActive('/dashboard', '/dashboard')).toBe(true);
    expect(isNavItemActive('/dashboard', '/calendar')).toBe(false);
    expect(isNavItemActive('/calendar', '/calendar/import')).toBe(true);
    expect(isNavItemActive('/lists', '/lists/list-1')).toBe(true);
    expect(isNavItemActive('/meals', '/meals/shop')).toBe(true);
    expect(isNavItemActive('/groceries', '/groceries/bulk')).toBe(true);
    expect(isNavItemActive('/chores/week', '/chores/series')).toBe(true);
    expect(isNavItemActive('/chores/week', '/verify')).toBe(true);
    expect(isNavItemActive('/settings', '/settings')).toBe(true);
    expect(isNavItemActive('/settings', '/settings/household')).toBe(true);
    expect(isNavItemActive('/settings', '/display/settings')).toBe(true);
    expect(isNavItemActive('/display', '/display/settings')).toBe(false);
  });
});
