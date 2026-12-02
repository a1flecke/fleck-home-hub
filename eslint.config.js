import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';

export default ts.config(
  { ignores: ['node_modules/**', '.svelte-kit/**', 'build/**', '.e2e-build/**', 'test-results/**', 'playwright-report/**', '.synthetic-sign-in-limit-*/**', '.claude/worktrees/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs['flat/recommended'],
  { languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } } },
  {
    files: ['src/**/*.svelte', 'src/**/*.svelte.ts', 'src/**/*.svelte.js', 'src/**/*.ts', 'src/**/*.js'],
    ignores: ['src/lib/server/**', 'src/**/*.server.*'],
    languageOptions: { globals: { ...globals.browser } }
  },
  {
    files: ['static/service-worker.js'],
    languageOptions: { globals: { ...globals.serviceworker } }
  },
  {
    files: ['src/lib/server/**', 'src/**/*.server.*', 'scripts/**', 'tests/**', '*.config.*', '.dependency-cruiser.cjs', '.agents/**', '.claude/**'],
    languageOptions: { globals: { ...globals.node } }
  },
  {
    files: ['e2e/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } }
  },
  { files: ['**/*.svelte'], languageOptions: { parserOptions: { parser: ts.parser, tsconfigRootDir: import.meta.dirname } } }
);
