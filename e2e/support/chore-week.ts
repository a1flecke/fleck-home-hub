import type { Page } from '@playwright/test';
import { freshHousehold, type SeededHousehold } from './households';

/**
 * The populated weekly-board household used by the chore-week and chore-edit specs. The first week
 * (2099-03-01) holds a pending, a reworked and a verified chore; a later one-off and a recurring
 * occurrence sit outside that week's counts. Two parents allow stale-edit conflicts.
 */
export function weekHousehold(): Promise<SeededHousehold> {
  return freshHousehold({
    name: 'Chore week household',
    members: [{ name: 'Week Parent', role: 'parent' }, { name: 'Week Parent Two', role: 'parent' }, { name: 'Week Kid', role: 'kid' }, { name: 'Week Sibling', role: 'kid' }],
    chores: [
      { key: 'pending', assignee: 'Week Kid', title: 'Week pending chore', dueDate: '2099-03-02', rewardCents: 100, status: 'pending_verification' },
      { key: 'rework', assignee: 'Week Kid', title: 'Week rework chore', dueDate: '2099-03-02', rewardCents: 150, status: 'needs_rework', reworkReason: 'Please put the games away' },
      { key: 'verified', assignee: 'Week Sibling', title: 'Week verified chore', dueDate: '2099-03-03', rewardCents: 200, status: 'verified' },
      { key: 'hydration', assignee: 'Week Kid', title: 'Week hydration chore', dueDate: '2099-04-06', rewardCents: 250 },
      { key: 'repeating', assignee: 'Week Kid', title: 'Week repeating chore', dueDate: '2099-03-09', rewardCents: 175 }
    ],
    series: [{ key: 'repeating', creator: 'Week Parent', assignee: 'Week Kid', title: 'Week repeating chore', rewardCents: 175, startDate: '2099-03-09', weekdays: [1], occurrences: ['repeating'] }]
  });
}

/** A parent and one child with no chores, for the board's empty state. */
export function emptyWeekHousehold(): Promise<SeededHousehold> {
  return freshHousehold({ name: 'Empty chore week household', members: [{ name: 'Week Empty Parent', role: 'parent' }, { name: 'Week Empty Kid', role: 'kid' }] });
}

/** A parent and a disabled parent in an unrelated household, for cross-household and disabled checks. */
export function otherHousehold(): Promise<SeededHousehold> {
  return freshHousehold({ members: [{ name: 'Other Parent', role: 'parent' }, { name: 'Disabled Parent', role: 'parent', disabled: true }] });
}

export function day(page: Page, date: string) {
  return page.getByRole('region', { name: `Chores for ${date}`, exact: true });
}
