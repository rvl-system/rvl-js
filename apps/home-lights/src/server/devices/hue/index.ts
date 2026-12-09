import { type HueLight, toHueStaging } from '../../../common/hueLights.ts';
import type { HueBridge, HueDevice } from '../../../common/messages.ts';
import { type Picks, planCommit } from '../../../common/stagedLights.ts';
import { getLights, saveLightsCommit } from '../../lights.ts';
import type { LitLight } from '../refresh.ts';
import { setLightStates, startBridge } from './bridge/index.ts';
import { readBridgeFile } from './bridgeFile.ts';
import { buildLightState } from './lightStates.ts';

// The bridge's file's address, undefined with no file. Its devices are null
// until the first listing, and kept through a listing that fails
let bridgeAddress: string | undefined;
let devices: HueDevice[] | null = null;

// Reads the bridge's file and, when there is one, watches the bridge. A file
// that doesn't fit throws, which stops the start. Calls onChange after each
// listing that differs from the last. A light with nothing to dim is an
// outlet
export function startVendor({ onChange }: { onChange: () => void }): void {
  const bridge = readBridgeFile();
  if (bridge === undefined) {
    return;
  }
  bridgeAddress = bridge.address;
  startBridge({
    bridge,
    onLightsChange: (latest) => {
      devices = latest.map(({ dimmable, ...light }) => ({
        ...light,
        kind: dimmable ? 'bulb' : 'outlet',
      }));
      onChange();
    },
  });
}

export function getVendorState(): HueBridge | null {
  return bridgeAddress === undefined
    ? null
    : { address: bridgeAddress, devices };
}

// Throws to refuse a commit, in words for the page. The lights' names and
// light IDs are read from the last listing here, never from the request. Two
// devices can't claim one light ID, so no commit is invalid
export function commitVendorLights(picks: Picks): void {
  if (bridgeAddress === undefined) {
    throw new Error('No Philips Hue bridge is configured');
  }
  if (devices === null) {
    throw new Error('The bridge has not been listed yet');
  }
  const staging = toHueStaging(getLights(), devices);
  const isKnown = (hardwareId: string) =>
    staging.devices.some((device) => device.hardwareId === hardwareId) ||
    staging.lights.some((light) => light.hardwareId === hardwareId);
  if (!picks.addHardwareIds.every(isKnown)) {
    throw new Error('A light to add is no longer listed');
  }
  saveLightsCommit(planCommit(staging.lights, staging.devices, picks));
}

// Every light added from the bridge, in one batch, so one in no zone is turned
// off too. Sent every time, changed or not, so a light switched on at the wall
// takes its state at the next change
export function refreshVendorLights(lights: LitLight<HueLight>[]): void {
  // With no bridge file, no bridge is connected
  if (bridgeAddress === undefined) {
    return;
  }
  setLightStates(
    lights.map(({ light, pattern }) => ({
      lightId: light.bridgeLightId,
      name: light.name,
      state: pattern === undefined ? { on: false } : buildLightState(pattern),
    }))
  );
}
