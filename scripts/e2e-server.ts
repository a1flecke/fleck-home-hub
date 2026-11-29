import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bootstrap } from '../src/lib/server/bootstrap';
import { startSeedServer } from './e2e-seed-server';
import { appCommand } from './e2e-app-command';

// Synthetic fixtures only, isolated from developer databases and credentials.
const directory = mkdtempSync(join(tmpdir(), 'fleck-e2e-'));
const config = { dbPath: join(directory, 'fixture.sqlite'), origin: 'http://127.0.0.1:4173', secret: 'synthetic-test-secret-only-not-for-production-1234' };
await bootstrap(config, { name: 'Sample Parent', email: 'parent@example.test', password: 'synthetic-parent-password', household: 'Example' });
// Every journey builds its own households through the seeding service (e2e/support/households.ts);
// the bootstrap parent above is the only account the fixture itself creates.
// Per-test isolated households for specs that must be repeatable (e2e/support/households.ts).
const seedServer = startSeedServer(config);
const mockRecipeFetch = fileURLToPath(new URL('./mock-recipe-fetch.cjs', import.meta.url));
const nodeOptions = [process.env.NODE_OPTIONS, '--require', mockRecipeFetch].filter(Boolean).join(' ');
const app = appCommand(4173, config.origin, 'main');
const child = spawn(app.command, app.args, {
  // Keep browser tests deterministic and offline: they never contact NWS, eMeals or use private coordinates.
  stdio: 'inherit', env: { ...process.env, ...app.env, DATABASE_PATH: config.dbPath, AUTH_SECRET: config.secret, AUTH_ORIGIN: config.origin, WEATHER_LATITUDE: '', WEATHER_LONGITUDE: '', E2E_RECIPE_FIXTURE: '1', NODE_OPTIONS: nodeOptions }
});
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => { seedServer.close(); rmSync(directory, { recursive: true, force: true }); process.exit(code ?? 1); });
child.on('error', () => { seedServer.close(); rmSync(directory, { recursive: true, force: true }); process.exit(1); });
