import { type SQLOutputValue } from 'node:sqlite';

import { type Light } from '../common/messages.ts';
import {
  describeSharedChannel,
  type FleetBoard,
  hasProblem,
  listSharedChannels,
  type Picks,
  planCommit,
} from '../common/rvlLights.ts';
import { getDatabase, refuseMissingKey, runInTransaction } from './database.ts';

// The boards Setup last handed over, kept through a leave of the fleet.
// Undefined until its first listing, and for good on a run with RVL off
let boards: FleetBoard[] | undefined;

export function storeFleetBoards(latest: FleetBoard[]): void {
  boards = latest;
}

function readLight(row: Record<string, SQLOutputValue>): Light {
  const { id, hardwareId, channel, name, zoneId } = row;
  if (
    typeof id !== 'number' ||
    typeof hardwareId !== 'string' ||
    typeof channel !== 'number' ||
    typeof name !== 'string' ||
    (typeof zoneId !== 'number' && zoneId !== null)
  ) {
    throw new Error('The database has a light that cannot be read');
  }
  return { id, hardwareId, channel, name, zoneId };
}

// In the order they were added
export function getLights(): Light[] {
  return getDatabase()
    .prepare(
      'SELECT id, hardware_id AS hardwareId, channel, name, zone_id AS zoneId FROM lights ORDER BY id'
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

// Throws to refuse a commit, in words for the page. The lights' channels and
// names are read from the boards here, never from the request
export function reconcileLights(picks: Picks): void {
  if (boards === undefined) {
    throw new Error('The boards have not been listed yet');
  }
  const listed = boards;
  const lights = getLights();
  const isKnown = (hardwareId: string) =>
    listed.some((board) => board.hardwareId === hardwareId) ||
    lights.some((light) => light.hardwareId === hardwareId);
  if (!picks.addHardwareIds.every(isKnown)) {
    throw new Error('A board to add is no longer listed');
  }
  const commit = planCommit(lights, listed, picks);
  if (hasProblem(commit.result, listed)) {
    const shared = listSharedChannels(commit.result, listed);
    throw new Error(
      ['Not saved', ...shared.map(describeSharedChannel)].join('. ')
    );
  }
  const database = getDatabase();
  // In this order, since SQLite checks a unique channel row by row: a light
  // can't move onto a channel that another still holds, nor a board be added
  // on a deleted light's
  runInTransaction(database, () => {
    const deleteOne = database.prepare('DELETE FROM lights WHERE id = ?');
    for (const light of commit.deleted) {
      deleteOne.run(light.id);
    }
    const park = database.prepare(
      'UPDATE lights SET channel = -id WHERE id = ?'
    );
    for (const light of commit.updated) {
      park.run(light.id);
    }
    const update = database.prepare(
      'UPDATE lights SET channel = ?, name = ? WHERE id = ?'
    );
    for (const light of commit.updated) {
      update.run(light.channel, light.name, light.id);
    }
    const add = database.prepare(
      'INSERT INTO lights (hardware_id, channel, name) VALUES (?, ?, ?)'
    );
    for (const light of commit.added) {
      add.run(light.hardwareId, light.channel, light.name);
    }
  });
}

// A light already gone is deleted all the same
export function deleteLight(id: number): void {
  getDatabase().prepare('DELETE FROM lights WHERE id = ?').run(id);
}
