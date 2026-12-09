import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Beside the database, the bridge's file, which the app only reads
export const APP_FOLDER = join(homedir(), '.homelights');
const DATABASE_FILE = join(APP_FOLDER, 'db.sqlite');

// Step n is STEPS[n - 1], and user_version is the last one applied. There is
// one, the schema, until the app is deployed, and a database made before an
// edit to it is deleted, not migrated. A second step needs the file copied
// aside before it runs, which nothing here does yet.
//
// A strip has a channel, and a bulb or an outlet the bridge's ID for its
// light, by the check on its row. A unique column takes any number of nulls.
// A channel has no range check: a commit parks a strip on a negative one
// before giving it its new channel.
//
// The On pattern, which an outlet takes to be on, is made here, and two
// triggers keep it as it is.
//
// A light with no row in scene_lights is off in that scene, so a light that
// joins a zone joins its scenes as off with nothing written.
//
// AUTOINCREMENT, so an ID is never handed out twice. Without it the newest
// row's ID goes to the next row once that row is deleted, and a drawer still
// open on the old one would save over the new
const STEPS = [
  `CREATE TABLE settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    theme TEXT NOT NULL DEFAULT 'auto'
      CHECK (theme IN ('auto', 'light', 'dark'))
  ) STRICT;
  INSERT INTO settings (id) VALUES (1);
  CREATE TABLE zones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE CHECK (name <> '' AND name = trim(name)),
    power INTEGER NOT NULL DEFAULT 0 CHECK (power IN (0, 1)),
    current_scene_id INTEGER REFERENCES scenes (id) ON DELETE SET NULL
  ) STRICT;
  CREATE TABLE lights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK (kind IN ('strip', 'bulb', 'outlet')),
    hardware_id TEXT NOT NULL UNIQUE,
    channel INTEGER UNIQUE,
    bridge_light_id TEXT UNIQUE,
    name TEXT NOT NULL,
    zone_id INTEGER REFERENCES zones (id) ON DELETE SET NULL,
    CHECK (
      kind = 'strip' AND channel IS NOT NULL AND bridge_light_id IS NULL
      OR kind IN ('bulb', 'outlet')
        AND bridge_light_id IS NOT NULL AND channel IS NULL
    )
  ) STRICT;
  CREATE TABLE patterns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE CHECK (name <> '' AND name = trim(name)),
    type TEXT NOT NULL
      CHECK (type IN ('solid', 'pulse', 'rainbow', 'colorCycle', 'wave', 'on')),
    fields TEXT NOT NULL CHECK (json_valid(fields))
  ) STRICT;
  INSERT INTO patterns (name, type, fields) VALUES ('On', 'on', '{}');
  CREATE TRIGGER on_pattern_kept_on_update BEFORE UPDATE ON patterns
  WHEN OLD.type = 'on'
  BEGIN
    SELECT RAISE(ABORT, 'The On pattern can''t be changed');
  END;
  CREATE TRIGGER on_pattern_kept_on_delete BEFORE DELETE ON patterns
  WHEN OLD.type = 'on'
  BEGIN
    SELECT RAISE(ABORT, 'The On pattern can''t be deleted');
  END;
  CREATE TABLE scenes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id INTEGER NOT NULL REFERENCES zones (id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (name <> '' AND name = trim(name)),
    UNIQUE (zone_id, name)
  ) STRICT;
  CREATE TABLE scene_lights (
    scene_id INTEGER NOT NULL REFERENCES scenes (id) ON DELETE CASCADE,
    light_id INTEGER NOT NULL REFERENCES lights (id) ON DELETE CASCADE,
    pattern_id INTEGER NOT NULL REFERENCES patterns (id) ON DELETE CASCADE,
    PRIMARY KEY (scene_id, light_id)
  ) STRICT;
  CREATE TRIGGER scene_light_in_zone BEFORE INSERT ON scene_lights
  WHEN (SELECT zone_id FROM lights WHERE id = NEW.light_id)
    IS NOT (SELECT zone_id FROM scenes WHERE id = NEW.scene_id)
  BEGIN
    SELECT RAISE(ABORT, 'A light of the scene is no longer in its zone');
  END;
  CREATE TRIGGER light_leaves_zone_scenes AFTER UPDATE OF zone_id ON lights
  WHEN NEW.zone_id IS NOT OLD.zone_id
  BEGIN
    DELETE FROM scene_lights WHERE light_id = NEW.id;
  END;`,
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

// SQLite's extended result codes for a constraint that failed
const UNIQUE_VIOLATION = 2067;
const FOREIGN_KEY_VIOLATION = 787;

function hasErrorCode(error: unknown, code: number): boolean {
  return error instanceof Error && 'errcode' in error && error.errcode === code;
}

// Runs a write to a table whose one unique value from a request is its name,
// and turns the table's refusal of a taken one into the page's words
export function refuseTakenName<Result>(
  name: string,
  write: () => Result
): Result {
  try {
    return write();
  } catch (error) {
    if (hasErrorCode(error, UNIQUE_VIOLATION)) {
      throw new Error(`"${name}" has already been taken`, { cause: error });
    }
    throw error;
  }
}

// Runs a write whose one key from a request may point at a row that is gone,
// and turns the table's refusal into the page's words
export function refuseMissingKey<Result>(
  reason: string,
  write: () => Result
): Result {
  try {
    return write();
  } catch (error) {
    if (hasErrorCode(error, FOREIGN_KEY_VIOLATION)) {
      throw new Error(reason, { cause: error });
    }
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

// Says which database is in play, since one made before an edit to the
// schema is not detected and has to be deleted by hand
export function openDatabase(): void {
  console.log(
    existsSync(DATABASE_FILE)
      ? `Reading the existing database at ${DATABASE_FILE}`
      : `No database found, creating one at ${DATABASE_FILE}`
  );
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
