import { type SQLOutputValue } from 'node:sqlite';

import { type Zone } from '../common/messages.ts';
import { getDatabase, refuseTakenName } from './database.ts';

function readZone(row: Record<string, SQLOutputValue>): Zone {
  const { id, name, power, currentSceneId } = row;
  if (
    typeof id !== 'number' ||
    typeof name !== 'string' ||
    typeof power !== 'number' ||
    (typeof currentSceneId !== 'number' && currentSceneId !== null)
  ) {
    throw new Error('The database has a zone that cannot be read');
  }
  return { id, name, power: power === 1, currentSceneId };
}

// In the order they were added
export function getZones(): Zone[] {
  return getDatabase()
    .prepare(
      'SELECT id, name, power, current_scene_id AS currentSceneId FROM zones ORDER BY id'
    )
    .all()
    .map(readZone);
}

// Each throws to refuse a request, in words for the page

function refuseGoneZone(changes: number | bigint): void {
  if (Number(changes) === 0) {
    throw new Error('That zone no longer exists');
  }
}

// A new zone is off and has no scene
export function createZone(name: string): void {
  refuseTakenName(name, () =>
    getDatabase().prepare('INSERT INTO zones (name) VALUES (?)').run(name)
  );
}

export function renameZone(id: number, name: string): void {
  const { changes } = refuseTakenName(name, () =>
    getDatabase()
      .prepare('UPDATE zones SET name = ? WHERE id = ?')
      .run(name, id)
  );
  refuseGoneZone(changes);
}

export function setZonePower(id: number, power: boolean): void {
  const { changes } = getDatabase()
    .prepare('UPDATE zones SET power = ? WHERE id = ?')
    .run(power ? 1 : 0, id);
  refuseGoneZone(changes);
}

// Its lights stay, in no zone, by the key's delete action. A zone already
// gone is deleted all the same
export function deleteZone(id: number): void {
  getDatabase().prepare('DELETE FROM zones WHERE id = ?').run(id);
}
