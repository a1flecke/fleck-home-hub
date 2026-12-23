import { describe, expect, it } from 'vitest';
import {
  badgeClasses,
  buttonClasses,
  cardClasses,
  chipClasses,
  choreStatusBadge,
  inputClasses,
  noticeClasses,
  noticeRole,
  segmentedTabClasses,
  segmentedTrackClasses
} from '../src/lib/ui/styles';

describe('shared UI primitive style tokens (#175)', () => {
  it('maps notice tones to semantic ARIA roles and consistent palette classes', () => {
    expect(noticeRole('status')).toBe('status');
    expect(noticeRole('warning')).toBe('status');
    expect(noticeRole('alert')).toBe('alert');
    expect(noticeClasses('status')).toContain('bg-teal-50');
    expect(noticeClasses('warning')).toContain('bg-amber-50');
    expect(noticeClasses('alert')).toContain('bg-rose-50');
  });

  it('provides consistent card tones and padding scales with crisp borders', () => {
    expect(cardClasses('default')).toContain('bg-white');
    expect(cardClasses('default')).toContain('border');
    expect(cardClasses('warm')).toContain('bg-amber-50');
    expect(cardClasses('subtle')).toContain('bg-teal-50');
    expect(cardClasses('sunken')).toContain('bg-stone-100');
    expect(cardClasses('default', 'compact')).toContain('p-4');
    expect(cardClasses('default', 'none')).not.toContain('p-5');
  });

  it('provides tactile button variants and accessible touch-target size tiers', () => {
    expect(buttonClasses('primary')).toContain('bg-teal-700');
    expect(buttonClasses('secondary')).toContain('border-teal-700');
    expect(buttonClasses('ghost')).toContain('text-stone-700');
    expect(buttonClasses('soft')).toContain('bg-teal-50');
    expect(buttonClasses('danger')).toContain('border-rose-700');
    expect(buttonClasses('dangerSolid')).toContain('bg-rose-700');

    expect(buttonClasses('primary', 'sm')).toContain('min-h-9');
    expect(buttonClasses('primary', 'md')).toContain('min-h-11');
    expect(buttonClasses('primary', 'lg')).toContain('min-h-12');
  });

  it('provides semantic badges, filter chips, segmented tabs, form input classes, and chore status pills', () => {
    expect(badgeClasses('neutral')).toContain('rounded-full');
    expect(badgeClasses('primary')).toContain('bg-teal-50');
    expect(badgeClasses('success')).toContain('bg-emerald-50');
    expect(badgeClasses('warning')).toContain('bg-amber-100');
    expect(badgeClasses('danger')).toContain('bg-rose-100');
    expect(badgeClasses('parent')).toContain('bg-amber-50');

    expect(chipClasses(true)).toContain('bg-teal-700');
    expect(chipClasses(true)).toContain('text-white');
    expect(chipClasses(false)).toContain('bg-white');

    expect(segmentedTrackClasses()).toContain('bg-stone-100');
    expect(segmentedTabClasses(true)).toContain('bg-white');
    expect(segmentedTabClasses(false)).toContain('text-stone-700');

    expect(inputClasses()).toContain('min-h-11');
    expect(inputClasses(true)).toContain('border-rose-600');

    expect(choreStatusBadge('todo', false)).toEqual({ label: 'To do', tone: 'neutral' });
    expect(choreStatusBadge('todo', true)).toEqual({ label: 'Overdue', tone: 'danger' });
    expect(choreStatusBadge('pending_verification', false)).toEqual({ label: 'Waiting for review', tone: 'warning' });
    expect(choreStatusBadge('needs_rework', false)).toEqual({ label: 'Needs rework', tone: 'danger' });
    expect(choreStatusBadge('verified', false)).toEqual({ label: 'Verified', tone: 'success' });
  });
});

