import { describe, expect, it } from 'vitest';
import { ICON_NAMES, ICON_PATHS } from '../src/lib/ui/icons';

const REQUIRED_ICONS = [
  'home',
  'sun',
  'calendar',
  'utensils',
  'shopping-bag',
  'check-circle',
  'list-checks',
  'pin',
  'wallet',
  'tv',
  'settings',
  'bell',
  'plus',
  'check',
  'chevron-left',
  'chevron-right',
  'chevron-down',
  'arrow-left',
  'search',
  'sparkles',
  'clock',
  'repeat',
  'edit',
  'trash',
  'share',
  'link',
  'refresh',
  'pause',
  'play',
  'alert-circle',
  'info',
  'users',
  'lock',
  'log-out',
  'more'
] as const;

describe('UI icon registry', () => {
  it('contains all 35 required icon names without duplicates', () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
    expect(ICON_NAMES.length).toBe(35);
    expect([...ICON_NAMES].sort()).toEqual([...REQUIRED_ICONS].sort());
  });

  it('maps every icon name to non-empty SVG path descriptors without extra keys', () => {
    expect(Object.keys(ICON_PATHS).sort()).toEqual([...ICON_NAMES].sort());

    for (const name of ICON_NAMES) {
      const paths = ICON_PATHS[name];
      expect(paths.length, `expected paths for icon "${name}"`).toBeGreaterThan(0);
      expect(new Set(paths).size, `duplicate path in icon "${name}"`).toBe(paths.length);
      for (const d of paths) {
        expect(d.trim().length, `empty path in icon "${name}"`).toBeGreaterThan(0);
        expect(/^[Mm]/.test(d.trim()), `path in icon "${name}" should start with M/m: ${d}`).toBe(true);
      }
    }
  });
});
