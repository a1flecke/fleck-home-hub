import { backupDatabase } from '../src/lib/server/backup';
import { readPrivateConfig } from './pilot/envfile.mjs';

function parseArgs(args: string[]) {
  let configFile: string | undefined;
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--config-file') {
      if (configFile !== undefined || !args[i + 1]) throw new Error('Usage: backup-db.ts [--config-file PATH] DESTINATION');
      configFile = args[++i];
    } else if (args[i].startsWith('-')) {
      throw new Error('Usage: backup-db.ts [--config-file PATH] DESTINATION');
    } else {
      positional.push(args[i]);
    }
  }
  if (positional.length !== 1) throw new Error('Usage: backup-db.ts [--config-file PATH] DESTINATION');
  return { configFile, destination: positional[0] };
}

try {
  const { configFile, destination } = parseArgs(process.argv.slice(2));
  const dbPath = configFile ? readPrivateConfig(configFile).DATABASE_PATH : process.env.DATABASE_PATH;
  if (!dbPath) throw new Error('DATABASE_PATH is required');
  await backupDatabase(dbPath, destination);
  console.log('Backup created and integrity checked.');
} catch (error) {
  const reason = error instanceof Error && error.message ? error.message : 'unexpected error';
  console.error(`Backup failed: ${reason}. An existing destination is never overwritten. Inspect any newly created destination before retrying.`);
  process.exitCode = 1;
}
