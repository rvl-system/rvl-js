// Philips Hue's lights against the devices on the bridge: the shared staging
// rules, with the bridge's ID for a device's light as its address. Two devices
// can't claim one light ID, so a light's only problem is being out of line

import type { BulbLight, HueDevice, Light, OutletLight } from './messages.ts';
import {
  describeLightsOutOfLine,
  type Device,
  type StagedLight,
} from './stagedLights.ts';

// The server's file that names the bridge, as the page shows its path
export const HUE_BRIDGE_FILE = '~/.homelights/hue-bridge.json';

export type HueLight = BulbLight | OutletLight;

export function selectHueLights(lights: Light[]): HueLight[] {
  return lights.filter(
    (light): light is HueLight =>
      light.kind === 'bulb' || light.kind === 'outlet'
  );
}

type HueKind = HueLight['kind'];

// The stored lights and the listed devices, as the staging rules read them,
// each with its kind for whoever writes the commit
export function toHueStaging(
  lights: Light[],
  devices: HueDevice[]
): {
  lights: (StagedLight<string> & { kind: HueKind })[];
  devices: (Device<string> & { kind: HueKind })[];
} {
  return {
    lights: selectHueLights(lights).map(
      ({ id, kind, hardwareId, name, bridgeLightId }) => ({
        id,
        kind,
        hardwareId,
        name,
        address: bridgeLightId,
      })
    ),
    devices: devices.map(({ kind, hardwareId, name, lightId }) => ({
      kind,
      hardwareId,
      name,
      address: lightId,
    })),
  };
}

export function listHueProblems(
  lights: Device<string>[],
  devices: Device<string>[]
): string[] {
  return describeLightsOutOfLine('Philips Hue', lights, devices);
}
