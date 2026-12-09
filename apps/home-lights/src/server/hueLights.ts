import { toHueStaging } from '../common/hueLights.ts';
import { type HueBridge, type HueBulb } from '../common/messages.ts';
import { type Picks, planCommit } from '../common/stagedLights.ts';
import { getDatabase, runInTransaction } from './database.ts';
import { type Bridge, startBridge } from './hue/index.ts';
import { getLights } from './lights.ts';

// The bridge's file's address, undefined with no file. Its bulbs are null
// until the first listing, and kept through a listing that fails
let bridgeAddress: string | undefined;
let bulbs: HueBulb[] | null = null;

export function getHueBridge(): HueBridge | null {
  return bridgeAddress === undefined ? null : { address: bridgeAddress, bulbs };
}

// Calls onChange after each listing that differs from the last
export function watchHueBridge(bridge: Bridge, onChange: () => void): void {
  bridgeAddress = bridge.address;
  startBridge({
    bridge,
    onBulbsChange: (latest) => {
      bulbs = latest;
      onChange();
    },
  });
}

// Throws to refuse a commit, in words for the page. The bulbs' names and
// light IDs are read from the last listing here, never from the request. Two
// bulbs can't claim one light ID, so no commit is invalid
export function reconcileHueLights(picks: Picks): void {
  if (bridgeAddress === undefined) {
    throw new Error('No Philips Hue bridge is configured');
  }
  if (bulbs === null) {
    throw new Error('The bridge has not been listed yet');
  }
  const { lights, devices } = toHueStaging(getLights(), bulbs);
  const isKnown = (hardwareId: string) =>
    devices.some((bulb) => bulb.hardwareId === hardwareId) ||
    lights.some((light) => light.hardwareId === hardwareId);
  if (!picks.addHardwareIds.every(isKnown)) {
    throw new Error('A bulb to add is no longer listed');
  }
  const commit = planCommit(lights, devices, picks);
  const database = getDatabase();
  runInTransaction(database, () => {
    const deleteOne = database.prepare('DELETE FROM lights WHERE id = ?');
    for (const light of commit.deleted) {
      deleteOne.run(light.id);
    }
    const update = database.prepare(
      'UPDATE lights SET bridge_light_id = ?, name = ? WHERE id = ?'
    );
    for (const light of commit.updated) {
      update.run(light.address, light.name, light.id);
    }
    const add = database.prepare(
      "INSERT INTO lights (kind, hardware_id, bridge_light_id, name) VALUES ('hue', ?, ?, ?)"
    );
    for (const light of commit.added) {
      add.run(light.hardwareId, light.address, light.name);
    }
  });
}
