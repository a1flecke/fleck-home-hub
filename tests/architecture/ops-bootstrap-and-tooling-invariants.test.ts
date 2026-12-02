import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function extractFunction(source: string, name: string): string {
  const match = new RegExp(`(?:export\\s+)?(?:async\\s+)?function\\s+${name}\\b`).exec(source);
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
  let angleDepth = 0;
  let braceStart = -1;
  for (; index < source.length; index++) {
    const ch = source[index];
    if (ch === '<') angleDepth++;
    else if (ch === '>' && angleDepth > 0) angleDepth--;
    else if (ch === '{' && angleDepth === 0) {
      braceStart = index;
      break;
    }
  }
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

function findIdentityMigrationViolations(source: string): string[] {
  const violations: string[] = [];
  if (!/import\.meta\.url/.test(source)) {
    violations.push('src/lib/server/identity.ts must resolve drizzle/ via import.meta.url rather than process.cwd()');
  }
  if (/readFileSync\(\s*['"]drizzle\//.test(source)) {
    violations.push('src/lib/server/identity.ts must not read drizzle/auth SQL using a cwd-relative path');
  }
  if (/migrationsFolder:\s*['"]drizzle['"]/.test(source)) {
    violations.push('src/lib/server/identity.ts must not pass a cwd-relative migrationsFolder to migrateDrizzle');
  }
  return violations;
}

function findOpsCliViolations(file: string, source: string): string[] {
  const violations: string[] = [];
  if (/readIdentityConfig/.test(source)) {
    violations.push(`${file} must not require AUTH_SECRET/AUTH_ORIGIN via readIdentityConfig`);
  }
  if (!/--config-file/.test(source) || !/readPrivateConfig/.test(source)) {
    violations.push(`${file} must support --config-file via readPrivateConfig`);
  }
  if (/\bcatch\s*\{/.test(source)) {
    violations.push(`${file} must not swallow failure causes in a bare catch {} block`);
  }
  return violations;
}

function findSnapshotPublishViolations(source: string): string[] {
  const violations: string[] = [];
  const linkIndex = source.indexOf('linkSync(path, finalPath)');
  if (linkIndex === -1) {
    violations.push('sqlite-snapshot.ts must publish snapshots via linkSync(path, finalPath)');
    return violations;
  }
  const afterLink = source.slice(linkIndex);
  if (!/openSync\(\s*parent\b/.test(afterLink) || !/fsyncSync\(/.test(afterLink)) {
    violations.push('sqlite-snapshot.ts publish() must fsync the parent directory after linkSync(path, finalPath)');
  }
  return violations;
}

function findBootstrapViolations(source: string): string[] {
  const violations: string[] = [];
  if (!/isManagedEmail/.test(source)) {
    violations.push('bootstrap.ts must reject reserved managed-child emails via isManagedEmail');
  }
  if (!/password\.length\s*>\s*128/.test(source)) {
    violations.push('bootstrap.ts must bound password length to <= 128 characters');
  }
  if (!/unlinkSync/.test(source)) {
    violations.push('bootstrap.ts must clean up the newly created DB file and sidecars on failure');
  }
  if (/INSERT INTO household[\s\S]*?input\.household\b/.test(source)) {
    violations.push('bootstrap.ts must persist trimmed household names rather than raw input.household');
  }
  return violations;
}

function findCiWorkflowViolations(source: string): string[] {
  const violations: string[] = [];
  if (/^\s*cancel-in-progress:\s*true\s*$/m.test(source)) {
    violations.push('.github/workflows/ci.yml must not cancel in-flight main CI runs (use github.ref != \'refs/heads/main\')');
  }
  if (!/cancel-in-progress:\s*\$\{\{\s*github\.ref\s*!=\s*'refs\/heads\/main'\s*\}\}/.test(source)) {
    violations.push('.github/workflows/ci.yml must guard cancel-in-progress with github.ref != \'refs/heads/main\'');
  }
  return violations;
}

function findEslintConfigViolations(source: string): string[] {
  const violations: string[] = [];
  const blocks = source.match(/\{[^{}]*globals\s*:\s*\{[^{}]*\}[^{}]*\}/g) ?? [];
  const combinedBlocks = source.match(/\{[^{}]*files\s*:[^{}]*languageOptions\s*:\s*\{[^{}]*globals\s*:\s*\{[^{}]*\}[^{}]*\}[^{}]*\}/g) ?? [];
  for (const block of blocks) {
    if (block.includes('globals.node') && block.includes('globals.browser')) {
      const scopedToE2e = combinedBlocks.some(entry => entry.includes(block) && /files:\s*\[\s*['"]e2e\/\*\*['"]\s*\]/.test(entry));
      if (!scopedToE2e) {
        violations.push('eslint.config.js must not merge globals.node and globals.browser outside e2e/**');
      }
    }
  }
  return violations;
}

function findFindMiseViolations(file: string, source: string): string[] {
  const violations: string[] = [];
  const fn = extractFunction(source, 'findMise');
  if (!fn) {
    violations.push(`${file} must define findMise`);
    return violations;
  }
  if (!/\.isFile\(\)/.test(fn) || !/constants\.X_OK/.test(fn)) {
    violations.push(`${file} findMise must verify both statSync(...).isFile() and accessSync(..., constants.X_OK)`);
  }
  return violations;
}

describe('ops, bootstrap, and tooling invariants', () => {
  it('resolves drizzle migrations relative to identity.ts and avoids AUTH_SECRET or bare catches in backup/migrate CLIs', () => {
    expect(findIdentityMigrationViolations(readFileSync('src/lib/server/identity.ts', 'utf8'))).toEqual([]);
    for (const file of ['scripts/backup-db.ts', 'scripts/migrate.ts']) {
      expect(findOpsCliViolations(file, readFileSync(file, 'utf8'))).toEqual([]);
    }
  });

  it('fsyncs the parent directory on snapshot publish and validates/cleans up in bootstrap.ts', () => {
    expect(findSnapshotPublishViolations(readFileSync('src/lib/server/sqlite-snapshot.ts', 'utf8'))).toEqual([]);
    expect(findBootstrapViolations(readFileSync('src/lib/server/bootstrap.ts', 'utf8'))).toEqual([]);
  });

  it('preserves main CI runs, scopes ESLint globals, and aligns findMise across pilot scripts', () => {
    expect(findCiWorkflowViolations(readFileSync('.github/workflows/ci.yml', 'utf8'))).toEqual([]);
    expect(findEslintConfigViolations(readFileSync('eslint.config.js', 'utf8'))).toEqual([]);
    for (const file of ['scripts/pilot/setup.ts', 'scripts/pilot/launchd.mjs']) {
      expect(findFindMiseViolations(file, readFileSync(file, 'utf8'))).toEqual([]);
    }
  });

  it('catches regressions via negative fixtures', () => {
    expect(findIdentityMigrationViolations(`
      const sql = readFileSync('drizzle/auth/0001_better_auth.sql', 'utf8');
      migrateDrizzle(drizzle(database), { migrationsFolder: 'drizzle' });
    `)).toHaveLength(3);

    expect(findOpsCliViolations('scripts/backup-db.ts', `
      import { readIdentityConfig } from '../src/lib/server/config';
      try { await backupDatabase(readIdentityConfig(process.env).dbPath, dest); } catch { console.error('fail'); }
    `)).toHaveLength(3);

    expect(findSnapshotPublishViolations(`
      publish() {
        assertAvailable();
        linkSync(path, finalPath);
      }
    `)).toHaveLength(1);

    expect(findBootstrapViolations(`
      export async function bootstrap(config, input) {
        db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run(id, input.household);
      }
    `)).toHaveLength(4);

    expect(findCiWorkflowViolations(`
      concurrency:
        group: ci-ref
        cancel-in-progress: true
    `)).toHaveLength(2);

    expect(findEslintConfigViolations(`
      export default ts.config(
        { languageOptions: { globals: { ...globals.node, ...globals.browser } } }
      );
    `)).toHaveLength(1);

    expect(findFindMiseViolations('scripts/pilot/setup.ts', `
      function findMise() {
        accessSync(file, constants.X_OK);
        return file;
      }
    `)).toHaveLength(1);
  });
});
