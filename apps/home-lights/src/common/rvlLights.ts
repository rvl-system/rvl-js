// RVL's lights against the boards on the fleet: the shared staging rules, with
// a board's channel as its address, and the one rule RVL adds, a channel that
// two boards claim

import type { Light, StripLight } from './messages.ts';
import {
  describeLightsOutOfLine,
  type Device,
  formatDeviceList,
  type StagedLight,
} from './stagedLights.ts';

// What the rules read of a board. One of Setup's boards fits as it is
export type FleetBoard = {
  hardwareId: string;
  channel: number;
  nickname: string;
};

export function selectRvlLights(lights: Light[]): StripLight[] {
  return lights.filter((light): light is StripLight => light.kind === 'strip');
}

type RvlKind = StripLight['kind'];

// The stored RVL lights and the listed boards, as the staging rules read them,
// each with its kind for whoever writes the commit
export function toRvlStaging(
  lights: Light[],
  boards: FleetBoard[]
): {
  lights: (StagedLight<number> & { kind: RvlKind })[];
  devices: (Device<number> & { kind: RvlKind })[];
} {
  return {
    lights: selectRvlLights(lights).map(
      ({ id, kind, hardwareId, name, channel }) => ({
        id,
        kind,
        hardwareId,
        name,
        address: channel,
      })
    ),
    devices: boards.map(({ hardwareId, nickname, channel }) => ({
      kind: 'strip',
      hardwareId,
      name: nickname,
      address: channel,
    })),
  };
}

// The channels that more than one board claims, lowest first. A light's
// stored channel is its board's claim and so is a listed board's own, so a
// missing light still holds its channel
function describeSharedChannels(
  lights: Device<number>[],
  boards: Device<number>[]
): string[] {
  // By channel, each claiming board under its hardware ID
  const claims = new Map<number, Map<string, Device<number>>>();
  function claimChannel(device: Device<number>): void {
    const claimants =
      claims.get(device.address) ?? new Map<string, Device<number>>();
    claimants.set(device.hardwareId, device);
    claims.set(device.address, claimants);
  }
  boards.forEach(claimChannel);
  // After the boards, so a light on its board's channel goes by its own name
  lights.forEach(claimChannel);
  return [...claims]
    .filter(([, claimants]) => claimants.size > 1)
    .sort(([a], [b]) => a - b)
    .map(
      ([channel, claimants]) =>
        `Channel ${channel} is used by ${formatDeviceList([...claimants.values()])}. Give each its own channel in RVL Setup.`
    );
}

// The one rule, each problem in words: the error banner shows when the stored
// lights have any, and a commit is valid when the lights it would leave have
// none. A light that is only missing is no problem, and neither is a board
// that hasn't been added
export function listRvlProblems(
  lights: Device<number>[],
  boards: Device<number>[]
): string[] {
  return [
    ...describeSharedChannels(lights, boards),
    ...describeLightsOutOfLine('RVL', lights, boards),
  ];
}
