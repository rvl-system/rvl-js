import { toHueStaging } from '../../../common/hueLights.ts';
import type { HueBridge, HueBulb, HueLight } from '../../../common/messages.ts';
import { type Picks, planCommit } from '../../../common/stagedLights.ts';
import { getLights, saveLightsCommit } from '../../lights.ts';
import type { LitLight } from '../refresh.ts';
import { setBulbStates, startBridge } from './bridge/index.ts';
import { readBridgeFile } from './bridgeFile.ts';
import { buildBulbState } from './bulbStates.ts';

// The bridge's file's address, undefined with no file. Its bulbs are null
// until the first listing, and kept through a listing that fails
let bridgeAddress: string | undefined;
let bulbs: HueBulb[] | null = null;

// Reads the bridge's file and, when there is one, watches the bridge. A file
// that doesn't fit throws, which stops the start. Calls onChange after each
// listing that differs from the last
export function startVendor({ onChange }: { onChange: () => void }): void {
  const bridge = readBridgeFile();
  if (bridge === undefined) {
    return;
  }
  bridgeAddress = bridge.address;
  startBridge({
    bridge,
    onBulbsChange: (latest) => {
      bulbs = latest;
      onChange();
    },
  });
}

export function getVendorState(): HueBridge | null {
  return bridgeAddress === undefined ? null : { address: bridgeAddress, bulbs };
}

// Throws to refuse a commit, in words for the page. The bulbs' names and
// light IDs are read from the last listing here, never from the request. Two
// bulbs can't claim one light ID, so no commit is invalid
export function commitVendorLights(picks: Picks): void {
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
  saveLightsCommit(planCommit(lights, devices, picks));
}

// Every bulb added as a light, in one batch, so one in no zone is turned off
// too. Sent every time, changed or not, so a bulb switched on at the wall
// takes its state at the next change
export function refreshVendorLights(lights: LitLight<HueLight>[]): void {
  // With no bridge file, no bridge is connected
  if (bridgeAddress === undefined) {
    return;
  }
  setBulbStates(
    lights.map(({ light, pattern }) => ({
      lightId: light.bridgeLightId,
      name: light.name,
      state: pattern === undefined ? { on: false } : buildBulbState(pattern),
    }))
  );
}
