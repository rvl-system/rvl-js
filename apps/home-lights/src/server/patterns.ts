import type { SQLOutputValue } from 'node:sqlite';

import { Compile } from 'typebox/compile';

import {
  type Pattern,
  type PatternDraft,
  StoredPatternSchema,
} from '../common/patterns.ts';
import { getDatabase, refuseTakenName } from './database.ts';

const storedValidator = Compile(StoredPatternSchema);

// A type's own fields are stored as JSON, so a stored pattern has no type
// until it is checked. One that fails is a database older than a change to a
// type's fields, which in development is deleted
function readPattern(row: Record<string, SQLOutputValue>): Pattern {
  const { id, name, type, fields } = row;
  const stored: unknown =
    typeof fields === 'string' ? JSON.parse(fields) : undefined;
  const draft: unknown =
    typeof stored === 'object' && stored !== null
      ? { ...stored, name, type }
      : undefined;
  if (typeof id !== 'number' || !storedValidator.Check(draft)) {
    throw new Error(
      `The database has a pattern that cannot be read, "${String(name)}"`
    );
  }
  return { ...draft, id };
}

// In the order they were added
export function getPatterns(): Pattern[] {
  return getDatabase()
    .prepare('SELECT id, name, type, fields FROM patterns ORDER BY id')
    .all()
    .map(readPattern);
}

// Each throws to refuse a request, in words for the page

export function createPattern({ name, type, ...fields }: PatternDraft): void {
  refuseTakenName(name, () =>
    getDatabase()
      .prepare('INSERT INTO patterns (name, type, fields) VALUES (?, ?, ?)')
      .run(name, type, JSON.stringify(fields))
  );
}

export function updatePattern(
  id: number,
  { name, type, ...fields }: PatternDraft
): void {
  const { changes } = refuseTakenName(name, () =>
    getDatabase()
      .prepare(
        'UPDATE patterns SET name = ?, type = ?, fields = ? WHERE id = ?'
      )
      .run(name, type, JSON.stringify(fields), id)
  );
  if (Number(changes) === 0) {
    throw new Error('That pattern no longer exists');
  }
}

// A pattern already gone is deleted all the same
export function deletePattern(id: number): void {
  getDatabase().prepare('DELETE FROM patterns WHERE id = ?').run(id);
}
