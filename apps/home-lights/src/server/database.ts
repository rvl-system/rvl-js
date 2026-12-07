import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATABASE_FILE = join(homedir(), '.homelights', 'db.sqlite');

// Step n is STEPS[n - 1], and user_version is the last one applied. There is
// one, the schema, until the app is deployed, and a database made before an
// edit to it is deleted, not migrated. A second step needs the file copied
// aside before it runs, which nothing here does yet.
//
// A light's channel has no range check: a commit parks a light on a negative
// one before giving it its new channel
const STEPS = [
  `CREATE TABLE settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    theme TEXT NOT NULL DEFAULT 'auto'
      CHECK (theme IN ('auto', 'light', 'dark'))
  ) STRICT;
  INSERT INTO settings (id) VALUES (1);
  CREATE TABLE lights (
    id INTEGER PRIMARY KEY,
    hardware_id TEXT NOT NULL UNIQUE,
    channel INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL
  ) STRICT;`,
];

let database: DatabaseSync | undefined;

function readVersion(opened: DatabaseSync): number {
  const row = opened.prepare('PRAGMA user_version').get();
  const version = row?.user_version;
  if (typeof version !== 'number') {
    throw new Error(`${DATABASE_FILE} has no readable version`);
  }
  return version;
}

// Writes that throw are rolled back, and the throw goes on to the caller
export function runInTransaction(
  opened: DatabaseSync,
  write: () => void
): void {
  opened.exec('BEGIN');
  try {
    write();
    opened.exec('COMMIT');
  } catch (error) {
    opened.exec('ROLLBACK');
    throw error;
  }
}

function applyStep(opened: DatabaseSync, step: number): void {
  // The version moves in the step's transaction, so a failed step leaves
  // both as they were
  runInTransaction(opened, () => {
    opened.exec(STEPS[step - 1]);
    opened.exec(`PRAGMA user_version = ${step}`);
  });
}

function applyPendingSteps(opened: DatabaseSync): void {
  const version = readVersion(opened);
  if (version > STEPS.length) {
    throw new Error(
      `${DATABASE_FILE} is at version ${version}, and this app knows ${STEPS.length}. It was made by a newer version of the app`
    );
  }
  for (let step = version + 1; step <= STEPS.length; step++) {
    applyStep(opened, step);
  }
}

export function openDatabase(): void {
  mkdirSync(dirname(DATABASE_FILE), { recursive: true });
  const opened = new DatabaseSync(DATABASE_FILE);
  applyPendingSteps(opened);
  database = opened;
}

export function getDatabase(): DatabaseSync {
  if (database === undefined) {
    throw new Error('The database is not open yet');
  }
  return database;
}
