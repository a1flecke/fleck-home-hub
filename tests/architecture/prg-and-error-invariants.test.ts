import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const errorBannerRoutes = [
  'src/routes/chores/series/+page.svelte',
  'src/routes/dashboard/+page.svelte',
  'src/routes/dashboard/KidDay.svelte',
  'src/routes/calendar/+page.svelte',
  'src/routes/settings/household/+page.svelte',
  'src/routes/settings/displays/+page.svelte',
  'src/routes/settings/sessions/+page.svelte'
];

function extractAction(source: string, name: string): string {
  const match = new RegExp(`\\b${name}:\\s*async\\s*\\(`).exec(source);
  if (!match) return '';
  let index = source.indexOf('(', match.index);
  let parenDepth = 0;
  for (; index < source.length; index++) {
    if (source[index] === '(') parenDepth++;
    else if (source[index] === ')') {
      parenDepth--;
      if (parenDepth === 0) {
        index++;
        break;
      }
    }
  }
  const arrow = source.indexOf('=>', index);
  const braceStart = source.indexOf('{', arrow === -1 ? index : arrow);
  if (braceStart === -1) return '';
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(match.index, i + 1);
    }
  }
  return source.slice(match.index);
}

function findErrorBannerViolations(file: string, source: string): string[] {
  const violations: string[] = [];
  if (/\{#if\s+form\?\.message\}\s*<p\s+role="status"/.test(source)) {
    violations.push(`${file} must not unconditionally announce form?.message with role="status"`);
  }
  if (file.endsWith('chores/series/+page.svelte') && /\{#if\s+form\?\.scheduleError\}\s*<p\s+role="alert"/.test(source)) {
    violations.push(`${file} must not render a duplicate scheduleError alert alongside form?.message`);
  }
  return violations;
}

function findPrgActionViolations(file: string, source: string, actions: string[]): string[] {
  const violations: string[] = [];
  for (const name of actions) {
    const body = extractAction(source, name);
    if (!body) {
      violations.push(`${file} missing expected action ${name}`);
      continue;
    }
    if (!/redirect\(\s*303\b/.test(body)) {
      violations.push(`${file} action ${name} must redirect(303, ...) on success (PRG)`);
    }
  }
  return violations;
}

function findNotAuthorizedMappingViolations(file: string, source: string): string[] {
  const violations: string[] = [];
  if (!/['"]Not authorized['"]/.test(source) || !/fail\(\s*403\b/.test(source)) {
    violations.push(`${file} must map concurrent 'Not authorized' errors to fail(403, ...)`);
  }
  return violations;
}

function findDisplayCancelViolations(source: string): string[] {
  const violations: string[] = [];
  const cancelBody = extractAction(source, 'cancel');
  if (!/DisplayPairingError/.test(cancelBody) || !/not-authorized/.test(cancelBody)) {
    violations.push('src/routes/settings/displays/+page.server.ts cancel must map DisplayPairingError not-authorized to 403');
  }
  return violations;
}

function findReworkErrorViolations(file: string, source: string): string[] {
  const violations: string[] = [];
  const body = extractAction(source, 'transition');
  if (!/reviewReason\(/.test(body)) {
    violations.push(`${file} transition must validate rework reasons via reviewReason before calling changeChore`);
  }
  if (!/fail\(\s*409\b/.test(body) || !/reworkError/.test(body)) {
    violations.push(`${file} transition must map stale changeChore failures to 409 while preserving reworkError`);
  }
  if (/catch\s*\{\s*return\s+fail\(\s*400,\s*\{\s*message:\s*action\s*===\s*['"]rework['"]/.test(body)) {
    violations.push(`${file} transition must not mask all rework failures as blank-reason 400 errors`);
  }
  return violations;
}

describe('PRG redirects, error banner roles, and status-code mapping invariants', () => {
  it('announces failed form submissions as role="alert" without duplicating errors', () => {
    for (const file of errorBannerRoutes) {
      expect(findErrorBannerViolations(file, readFileSync(file, 'utf8'))).toEqual([]);
    }
  });

  it('uses 303 PRG redirects on calendar, dashboard create, series, and groceries clearBought', () => {
    expect(findPrgActionViolations('src/routes/calendar/+page.server.ts', readFileSync('src/routes/calendar/+page.server.ts', 'utf8'), ['saveEvent', 'cancel', 'addInbox', 'archive'])).toEqual([]);
    expect(findPrgActionViolations('src/routes/dashboard/+page.server.ts', readFileSync('src/routes/dashboard/+page.server.ts', 'utf8'), ['create'])).toEqual([]);
    expect(findPrgActionViolations('src/routes/chores/series/+page.server.ts', readFileSync('src/routes/chores/series/+page.server.ts', 'utf8'), ['series', 'seriesControl'])).toEqual([]);
    expect(findPrgActionViolations('src/routes/groceries/+page.server.ts', readFileSync('src/routes/groceries/+page.server.ts', 'utf8'), ['clearBought'])).toEqual([]);
  });

  it('maps concurrent authorization, display pairing, and rework errors accurately', () => {
    for (const file of [
      'src/routes/lists/[id]/+page.server.ts',
      'src/routes/calendar/+page.server.ts',
      'src/routes/expenses/+page.server.ts',
      'src/routes/settings/household/+page.server.ts'
    ]) {
      expect(findNotAuthorizedMappingViolations(file, readFileSync(file, 'utf8'))).toEqual([]);
    }
    expect(findDisplayCancelViolations(readFileSync('src/routes/settings/displays/+page.server.ts', 'utf8'))).toEqual([]);
    for (const file of ['src/routes/dashboard/+page.server.ts', 'src/routes/chores/history/+page.server.ts']) {
      expect(findReworkErrorViolations(file, readFileSync(file, 'utf8'))).toEqual([]);
    }
  });

  it('catches regressions via negative fixtures', () => {
    expect(findErrorBannerViolations('src/routes/chores/series/+page.svelte', `
      {#if form?.message}<p role="status" class="bg-teal-50">{form.message}</p>{/if}
      {#if form?.scheduleError}<p role="alert" class="bg-rose-50">{form.message}</p>{/if}
    `)).toHaveLength(2);

    expect(findPrgActionViolations('src/routes/dashboard/+page.server.ts', `
      export const actions = {
        create: async ({ request }) => { return { message: 'Chore added.' }; }
      };
    `, ['create'])).toHaveLength(1);

    expect(findNotAuthorizedMappingViolations('src/routes/calendar/+page.server.ts', `
      try { createEvent(); } catch { return fail(400, { message: 'Unable to save' }); }
    `)).toHaveLength(1);

    expect(findDisplayCancelViolations(`
      export const actions = {
        cancel: async ({ request }) => { try { revokePairing(); } catch { return fail(400, { message: 'bad' }); } }
      };
    `)).toHaveLength(1);

    expect(findReworkErrorViolations('src/routes/dashboard/+page.server.ts', `
      export const actions = {
        transition: async ({ request }) => {
          try { changeChore(); }
          catch { return fail(400, { message: action === 'rework' ? 'Enter a reason for returning this work.' : 'Unable' }); }
        }
      };
    `)).toHaveLength(3);
  });
});
