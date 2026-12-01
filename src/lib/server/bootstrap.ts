import { closeSync, openSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { provisionIdentity, migrate } from './identity';
import { isManagedEmail } from './managed-children';

type Config = { dbPath: string; origin: string; secret: string };
type Input = { name: string; email: string; password: string; household: string };

const sidecarSuffixes = ['', '-wal', '-shm', '-journal'];

function cleanupNewDatabase(dbPath: string) {
  for (const suffix of sidecarSuffixes) {
    try { unlinkSync(dbPath + suffix); } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

function normalizeAccountInput(input: Omit<Input, 'household'>) {
  const name = input.name.trim();
  const email = input.email.trim();
  const { password } = input;
  if (
    !name || name.length > 100 ||
    !email || email.length > 254 || isManagedEmail(email) ||
    password.length < 12 || password.length > 128
  ) {
    throw new Error('A valid name (1-100 chars), email (up to 254 chars), and password (12-128 chars) are required');
  }
  return { name, email, password };
}

export async function bootstrap(config: Config, input: Input) {
  const household = input.household.trim();
  if (!household || household.length > 100) {
    throw new Error('A household name of 1 to 100 characters is required');
  }
  const account = normalizeAccountInput(input);
  // Exclusive creation makes concurrent or repeated bootstrap fail rather than overwrite a household.
  const fd = openSync(config.dbPath, 'wx', 0o600);
  closeSync(fd);
  let committed = false;
  let db: Database.Database | undefined;
  try {
    db = new Database(config.dbPath, { fileMustExist: true });
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');
    await migrate(db);
    const householdId = randomUUID();
    await provisionIdentity(db, config, account, (userId) => {
      db!.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run(householdId, household);
      db!.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(userId, householdId, 'parent');
    });
    committed = true;
    return householdId;
  } finally {
    db?.close();
    if (!committed) cleanupNewDatabase(config.dbPath);
  }
}

export async function addKid(config: Config, householdId: string, input: Omit<Input, 'household'>) {
  const account = normalizeAccountInput(input);
  const db = new Database(config.dbPath, { fileMustExist: true });
  try {
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');
    if (!db.prepare('SELECT 1 FROM household WHERE id = ?').get(householdId)) throw new Error('Household not found');
    await provisionIdentity(db, config, account, (userId) => {
      db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(userId, householdId, 'kid');
    });
  } finally { db.close(); }
}
