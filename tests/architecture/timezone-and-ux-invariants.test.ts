import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

function svelteFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return svelteFiles(full);
    return entry.endsWith('.svelte') ? [relative(process.cwd(), full)] : [];
  });
}

function findTemplateLocaleViolations(file: string, source: string): string[] {
  const violations: string[] = [];
  if (/\.toLocale(?:String|DateString|TimeString)\s*\(/.test(source)) {
    violations.push(`${file} must not call .toLocale*String() in templates; format timestamps server-side with household timezone`);
  }
  if (file.endsWith('ItemRow.svelte') && /\}\s*UTC<\/time>/.test(source)) {
    violations.push(`${file} must render household-local completedAtLabel rather than raw UTC`);
  }
  return violations;
}

function findShopTimezoneViolations(source: string): string[] {
  const violations: string[] = [];
  if (/localDate\(\s*new Date\(\)\s*,\s*['"]America\/Chicago['"]\s*\)/.test(source)) {
    violations.push('src/routes/meals/shop/+page.server.ts must read household_settings.timezone instead of hardcoding America/Chicago');
  }
  return violations;
}

function findUxPapercutViolations(files: {
  verifyPage: string;
  signInPage: string;
  displaySettingsPage: string;
  mealsShareRoute: string;
  dashboardPage: string;
  seriesPage: string;
  childProfiles: string;
}): string[] {
  const violations: string[] = [];
  if (/chore\.rewardCents\s*===\s*null/.test(files.verifyPage)) {
    violations.push('verify/+page.svelte must treat 0-cent chores as no reward (!chore.rewardCents), not chore.rewardCents === null');
  }
  if (/href=\{resolve\(['"]\/['"]\)\}[^>]*>← Family display/.test(files.signInPage)) {
    violations.push('sign-in/+page.svelte Family display link must point to /display, not /');
  }
  if (/href=\{resolve\(['"]\/display['"]\)\}[^>]*>View family display/.test(files.displaySettingsPage)) {
    violations.push('display/settings/+page.svelte View family display link must preserve the selected household query');
  }
  if (!/suggestedTitle/.test(files.mealsShareRoute)) {
    violations.push('meals/share/+page.server.ts must include suggestedTitle in recipeDraft so eMeals preview can upgrade URL-slug titles');
  }
  if (/Number\(\s*(?:createError\.reward|rejected\.amount)\s*\)/.test(files.dashboardPage)) {
    violations.push('dashboard/+page.svelte must not coerce rejected draft strings with Number(...)');
  }
  if (/Number\(\s*newSeries\.reward\s*\)/.test(files.seriesPage)) {
    violations.push('chores/series/+page.svelte must not coerce rejected draft strings with Number(...)');
  }
  if (!/signInAttempted/.test(files.childProfiles)) {
    violations.push('ChildProfiles.svelte must keep the sign-in disclosure open when signInAttempted is true');
  }
  return violations;
}

describe('timezone, locale, and UX polish invariants', () => {
  it('avoids template .toLocale*String() calls, raw UTC item timestamps, and hardcoded shop timezone', () => {
    const violations = [
      ...svelteFiles('src/routes'),
      ...svelteFiles('src/lib')
    ].flatMap(file => findTemplateLocaleViolations(file, readFileSync(file, 'utf8')));
    expect(violations).toEqual([]);
    expect(findShopTimezoneViolations(readFileSync('src/routes/meals/shop/+page.server.ts', 'utf8'))).toEqual([]);
  });

  it('preserves UX and copy invariants across verify, sign-in, display, meals, dashboard, series, and child profiles', () => {
    expect(findUxPapercutViolations({
      verifyPage: readFileSync('src/routes/verify/+page.svelte', 'utf8'),
      signInPage: readFileSync('src/routes/sign-in/+page.svelte', 'utf8'),
      displaySettingsPage: readFileSync('src/routes/display/settings/+page.svelte', 'utf8'),
      mealsShareRoute: readFileSync('src/routes/meals/share/+page.server.ts', 'utf8'),
      dashboardPage: readFileSync('src/routes/dashboard/+page.svelte', 'utf8'),
      seriesPage: readFileSync('src/routes/chores/series/+page.svelte', 'utf8'),
      childProfiles: readFileSync('src/lib/onboarding/ChildProfiles.svelte', 'utf8')
    })).toEqual([]);
  });

  it('catches regressions via negative fixtures', () => {
    expect(findTemplateLocaleViolations('src/routes/settings/sessions/+page.svelte', `
      const when = (v: number) => new Date(v).toLocaleString();
    `)).toHaveLength(1);
    expect(findTemplateLocaleViolations('src/routes/lists/[id]/ItemRow.svelte', `
      <time datetime={item.completedAt}>{item.completedAt} UTC</time>
    `)).toHaveLength(1);
    expect(findShopTimezoneViolations(`
      start = weekStartFrom(String(form.get('week') ?? ''), localDate(new Date(), 'America/Chicago'));
    `)).toHaveLength(1);
    expect(findUxPapercutViolations({
      verifyPage: `{chore.rewardCents === null ? 'No reward' : money(chore.rewardCents)}`,
      signInPage: `<a href={resolve('/')}>← Family display</a>`,
      displaySettingsPage: `<a href={resolve('/display')}>View family display</a>`,
      mealsShareRoute: `return { recipeDraft: { recipeUrl: link.url, title } };`,
      dashboardPage: `let createReward = $derived(createError?.reward ? Number(createError.reward) : undefined);`,
      seriesPage: `let recurringReward = $derived(newSeries?.reward ? Number(newSeries.reward) : undefined);`,
      childProfiles: `<Disclosure expanded={Boolean(addDraft?.username)}>`
    })).toHaveLength(7);
  });
});
