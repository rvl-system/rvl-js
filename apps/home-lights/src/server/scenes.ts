import { type DatabaseSync, type SQLOutputValue } from 'node:sqlite';

import { type LightPattern, type Scene } from '../common/messages.ts';
import {
  getDatabase,
  refuseMissingKey,
  refuseTakenName,
  runInTransaction,
} from './database.ts';

function readLightPattern(row: Record<string, SQLOutputValue>): {
  sceneId: number;
  lightPattern: LightPattern;
} {
  const { sceneId, lightId, patternId } = row;
  if (
    typeof sceneId !== 'number' ||
    typeof lightId !== 'number' ||
    typeof patternId !== 'number'
  ) {
    throw new Error('The database has a scene light that cannot be read');
  }
  return { sceneId, lightPattern: { lightId, patternId } };
}

// In the order they were added, each with its lights in the order they were
// added
export function getScenes(): Scene[] {
  const database = getDatabase();
  const lightPatterns = database
    .prepare(
      'SELECT scene_id AS sceneId, light_id AS lightId, pattern_id AS patternId FROM scene_lights ORDER BY light_id'
    )
    .all()
    .map(readLightPattern);
  return database
    .prepare('SELECT id, zone_id AS zoneId, name FROM scenes ORDER BY id')
    .all()
    .map(({ id, zoneId, name }) => {
      if (
        typeof id !== 'number' ||
        typeof zoneId !== 'number' ||
        typeof name !== 'string'
      ) {
        throw new Error('The database has a scene that cannot be read');
      }
      return {
        id,
        zoneId,
        name,
        lightPatterns: lightPatterns
          .filter(({ sceneId }) => sceneId === id)
          .map(({ lightPattern }) => lightPattern),
      };
    });
}

// Each throws to refuse a request, in words for the page. A light of another
// zone is refused by the table's trigger, in its own words

function insertLightPatterns(
  database: DatabaseSync,
  sceneId: number | bigint,
  lightPatterns: LightPattern[]
): void {
  const insert = database.prepare(
    'INSERT INTO scene_lights (scene_id, light_id, pattern_id) VALUES (?, ?, ?)'
  );
  for (const { lightId, patternId } of lightPatterns) {
    refuseMissingKey('A pattern of the scene no longer exists', () =>
      insert.run(sceneId, lightId, patternId)
    );
  }
}

export function createScene(
  zoneId: number,
  name: string,
  lightPatterns: LightPattern[]
): void {
  const database = getDatabase();
  runInTransaction(database, () => {
    const { lastInsertRowid } = refuseTakenName(name, () =>
      refuseMissingKey('That zone no longer exists', () =>
        database
          .prepare('INSERT INTO scenes (zone_id, name) VALUES (?, ?)')
          .run(zoneId, name)
      )
    );
    insertLightPatterns(database, lastInsertRowid, lightPatterns);
  });
}

export function updateScene(
  id: number,
  name: string,
  lightPatterns: LightPattern[]
): void {
  const database = getDatabase();
  runInTransaction(database, () => {
    const { changes } = refuseTakenName(name, () =>
      database.prepare('UPDATE scenes SET name = ? WHERE id = ?').run(name, id)
    );
    if (Number(changes) === 0) {
      throw new Error('That scene no longer exists');
    }
    database.prepare('DELETE FROM scene_lights WHERE scene_id = ?').run(id);
    insertLightPatterns(database, id, lightPatterns);
  });
}

// A zone's current scene, if it was this one, goes with it by the key. A
// scene already gone is deleted all the same
export function deleteScene(id: number): void {
  getDatabase().prepare('DELETE FROM scenes WHERE id = ?').run(id);
}

// The zone is found through the scene, so no zone can be given another zone's
// scene. Selecting turns the zone on
export function selectScene(id: number): void {
  const { changes } = getDatabase()
    .prepare(
      'UPDATE zones SET current_scene_id = ?, power = 1 WHERE id = (SELECT zone_id FROM scenes WHERE id = ?)'
    )
    .run(id, id);
  if (Number(changes) === 0) {
    throw new Error('That scene no longer exists');
  }
}
