// Philips Hue's lights against the bulbs on the bridge: the shared staging
// rules, with the bridge's ID for a bulb's light as its address. Two bulbs
// can't claim one light ID, so a bulb's only problem is being out of line

import { type HueBulb, type HueLight, type Light } from './messages.ts';
import { type Device, type StagedLight } from './stagedLights.ts';

// The server's file that names the bridge, as the page shows its path
export const HUE_BRIDGE_FILE = '~/.homelights/hue-bridge.json';

export function selectHueLights(lights: Light[]): HueLight[] {
  return lights.filter((light): light is HueLight => light.kind === 'hue');
}

type HueKind = HueLight['kind'];

// The stored bulbs and the listed ones, as the staging rules read them, each
// with its kind for whoever writes the commit
export function toHueStaging(
  lights: Light[],
  bulbs: HueBulb[]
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
    devices: bulbs.map(({ hardwareId, name, lightId }) => ({
      kind: 'hue',
      hardwareId,
      name,
      address: lightId,
    })),
  };
}
