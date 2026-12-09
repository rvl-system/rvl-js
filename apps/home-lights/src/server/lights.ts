import { type SQLOutputValue } from 'node:sqlite';

import { type Light } from '../common/messages.ts';
import { type Pattern } from '../common/patterns.ts';
import { getDatabase, refuseMissingKey, runInTransaction } from './database.ts';

// A light with the pattern it is to show, or none when it is to be off, as
// the refresh hands each vendor its own lights
export type LitLight<Kind extends Light> = {
  light: Kind;
  pattern: Pattern | undefined;
};

// The column a kind's address is stored in
const ADDRESS_COLUMNS = {
  rvl: 'channel',
  hue: 'bridge_light_id',
} as const satisfies Record<Light['kind'], string>;

type AddressOfKind =
  { kind: 'rvl'; address: number } | { kind: 'hue'; address: string };

// What a vendor hands over once it has worked out its commit
type LightsCommit = {
  deleted: { id: number }[];
  updated: (AddressOfKind & { id: number; name: string })[];
  added: (AddressOfKind & { hardwareId: string; name: string })[];
};

function readLight(row: Record<string, SQLOutputValue>): Light {
  const { id, kind, hardwareId, channel, bridgeLightId, name, zoneId } = row;
  if (
    typeof id === 'number' &&
    typeof hardwareId === 'string' &&
    typeof name === 'string' &&
    (typeof zoneId === 'number' || zoneId === null)
  ) {
    const base = { id, hardwareId, name, zoneId };
    if (kind === 'rvl' && typeof channel === 'number') {
      return { ...base, kind, channel };
    }
    if (kind === 'hue' && typeof bridgeLightId === 'string') {
      return { ...base, kind, bridgeLightId };
    }
  }
  throw new Error('The database has a light that cannot be read');
}

// In the order they were added
export function getLights(): Light[] {
  return getDatabase()
    .prepare(
      'SELECT id, kind, hardware_id AS hardwareId, channel, bridge_light_id AS bridgeLightId, name, zone_id AS zoneId FROM lights ORDER BY id'
    )
    .all()
    .map(readLight);
}

// Throws to refuse it, in words for the page
export function setLightZone(id: number, zoneId: number | null): void {
  const { changes } = refuseMissingKey('That zone no longer exists', () =>
    getDatabase()
      .prepare('UPDATE lights SET zone_id = ? WHERE id = ?')
      .run(zoneId, id)
  );
  if (Number(changes) === 0) {
    throw new Error('That light no longer exists');
  }
}

// Every vendor's commit, written in one order, since SQLite checks a unique
// address row by row: the deletes, then each updated strip parked on the
// negative of its row ID, then each update, then the adds. So a strip can't
// move onto a channel another still holds, nor a light be added on a deleted
// one's address. Only a channel is parked, since two lights can swap one, and
// a bridge light's row refuses a channel
export function saveLightsCommit({
  deleted,
  updated,
  added,
}: LightsCommit): void {
  const database = getDatabase();
  runInTransaction(database, () => {
    const deleteOne = database.prepare('DELETE FROM lights WHERE id = ?');
    for (const { id } of deleted) {
      deleteOne.run(id);
    }
    const park = database.prepare(
      'UPDATE lights SET channel = -id WHERE id = ?'
    );
    for (const light of updated) {
      if (light.kind === 'rvl') {
        park.run(light.id);
      }
    }
    for (const { kind, address, name, id } of updated) {
      database
        .prepare(
          `UPDATE lights SET ${ADDRESS_COLUMNS[kind]} = ?, name = ? WHERE id = ?`
        )
        .run(address, name, id);
    }
    for (const { kind, hardwareId, address, name } of added) {
      database
        .prepare(
          `INSERT INTO lights (kind, hardware_id, ${ADDRESS_COLUMNS[kind]}, name) VALUES (?, ?, ?, ?)`
        )
        .run(kind, hardwareId, address, name);
    }
  });
}

// A light already gone is deleted all the same
export function deleteLight(id: number): void {
  getDatabase().prepare('DELETE FROM lights WHERE id = ?').run(id);
}
