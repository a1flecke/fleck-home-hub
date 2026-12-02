import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { readPrivateConfig } from './pilot/envfile.mjs';

function parseArgs(args: string[]) {
  if (args.length === 0) return { configFile: undefined };
  if (args.length === 2 && args[0] === '--config-file' && args[1]) return { configFile: args[1] };
  throw new Error('Usage: migrate.ts [--config-file PATH]');
}

try {
  const { configFile } = parseArgs(process.argv.slice(2));
  const dbPath = configFile ? readPrivateConfig(configFile).DATABASE_PATH : process.env.DATABASE_PATH;
  if (!dbPath) throw new Error('DATABASE_PATH is required');
  const db = new Database(dbPath, { fileMustExist: true });
  try {
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');
    await migrate(db);
  } finally {
    db.close();
  }
  console.log('Migrations completed.');
} catch (error) {
  const reason = error instanceof Error && error.message ? error.message : 'unexpected error';
  console.error(`Migration failed: ${reason}. Keep your backup and inspect the database before retrying.`);
  process.exitCode = 1;
}
