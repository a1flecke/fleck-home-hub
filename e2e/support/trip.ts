import { freshHousehold, signInAs, type SeededHousehold } from './households';

export { signInAs };

/**
 * The trip-preparation household: two parents and two children, so checklists, events and
 * dashboard summaries start empty and exact in every test.
 */
export function tripHousehold(): Promise<SeededHousehold> {
  return freshHousehold({
    name: 'Trip preparation household',
    members: [{ name: 'Trip Parent', role: 'parent' }, { name: 'Trip Co-parent', role: 'parent' }, { name: 'Alex', role: 'kid' }, { name: 'Riley', role: 'kid' }]
  });
}
