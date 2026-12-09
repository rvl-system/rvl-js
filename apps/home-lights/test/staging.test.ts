import { expect, test } from 'vitest';

import { toHueStaging } from '../src/common/hueLights.ts';
import type {
  BulbLight,
  HueDevice,
  OutletLight,
  StripLight,
} from '../src/common/messages.ts';
import {
  describeSharedChannel,
  type FleetBoard,
  hasRvlProblem,
  listSharedChannels,
  toRvlStaging,
} from '../src/common/rvlLights.ts';
import {
  hasLightOutOfLine,
  listMissingLights,
  planCommit,
} from '../src/common/stagedLights.ts';

function strip(id: number, name: string, channel: number): StripLight {
  return {
    id,
    kind: 'strip',
    hardwareId: `board-${name}`,
    name,
    zoneId: null,
    channel,
  };
}

function boardFor(name: string, channel: number): FleetBoard {
  return { hardwareId: `board-${name}`, nickname: name, channel };
}

function lamp(id: number, name: string, lightId: string): BulbLight {
  return {
    id,
    kind: 'bulb',
    hardwareId: `mac-${name}`,
    name,
    zoneId: null,
    bridgeLightId: lightId,
  };
}

function listed(
  kind: HueDevice['kind'],
  name: string,
  lightId: string
): HueDevice {
  return { kind, hardwareId: `mac-${name}`, name, lightId };
}

test("a strip whose board isn't listed is missing, and is no problem", () => {
  const staging = toRvlStaging(
    [strip(1, 'Left', 1), strip(2, 'Right', 2)],
    [boardFor('Right', 2)]
  );
  expect(listMissingLights(staging.lights, staging.devices)).toMatchObject([
    { id: 1, name: 'Left' },
  ]);
  expect(hasRvlProblem(staging.lights, staging.devices)).toBe(false);
});

test('a strip is out of line when its board has another name or channel', () => {
  const lights = [strip(1, 'Left', 1)];
  const inLine = toRvlStaging(lights, [boardFor('Left', 1)]);
  expect(hasLightOutOfLine(inLine.lights, inLine.devices)).toBe(false);
  const moved = toRvlStaging(lights, [boardFor('Left', 4)]);
  expect(hasLightOutOfLine(moved.lights, moved.devices)).toBe(true);
  expect(hasRvlProblem(moved.lights, moved.devices)).toBe(true);
  const renamed = toRvlStaging(lights, [
    { ...boardFor('Left', 1), nickname: 'Left bar' },
  ]);
  expect(hasLightOutOfLine(renamed.lights, renamed.devices)).toBe(true);
});

test('the channels more than one board claims are listed lowest first, a missing light holding its own', () => {
  const staging = toRvlStaging(
    [strip(1, 'Gone', 5)],
    [
      boardFor('Middle', 5),
      boardFor('Left', 3),
      boardFor('Right', 3),
      { hardwareId: 'board-blank', nickname: '', channel: 3 },
      boardFor('Alone', 1),
    ]
  );
  const shared = listSharedChannels(staging.lights, staging.devices);
  expect(shared).toEqual([
    { channel: 3, names: ['Left', 'Right', 'unnamed'] },
    { channel: 5, names: ['Middle', 'Gone'] },
  ]);
  expect(shared.map(describeSharedChannel)).toEqual([
    'Channel 3: Left, Right, and unnamed',
    'Channel 5: Middle and Gone',
  ]);
  expect(hasRvlProblem(staging.lights, staging.devices)).toBe(true);
});

test('a Hue light is out of line when its device has another name or light ID', () => {
  const lights = [lamp(1, 'Desk', 'light-1')];
  const inLine = toHueStaging(lights, [listed('bulb', 'Desk', 'light-1')]);
  expect(hasLightOutOfLine(inLine.lights, inLine.devices)).toBe(false);
  const paired = toHueStaging(lights, [listed('bulb', 'Desk', 'light-7')]);
  expect(hasLightOutOfLine(paired.lights, paired.devices)).toBe(true);
  const renamed = toHueStaging(lights, [
    { ...listed('bulb', 'Desk', 'light-1'), name: 'Desk lamp' },
  ]);
  expect(hasLightOutOfLine(renamed.lights, renamed.devices)).toBe(true);
});

test("a commit carries each light's kind, and adds a device as it was listed", () => {
  const tree: OutletLight = {
    id: 2,
    kind: 'outlet',
    hardwareId: 'mac-Tree',
    name: 'Tree',
    zoneId: null,
    bridgeLightId: 'light-2',
  };
  const plug = listed('outlet', 'Plug', 'light-3');
  const staging = toHueStaging(
    [lamp(1, 'Desk', 'light-1'), tree],
    [
      listed('bulb', 'Desk', 'light-1'),
      { ...listed('outlet', 'Tree', 'light-9'), hardwareId: 'mac-Tree' },
      plug,
    ]
  );
  const commit = planCommit(staging.lights, staging.devices, {
    addHardwareIds: [plug.hardwareId],
    deleteLightIds: [1],
  });
  expect(commit.deleted).toMatchObject([{ id: 1, kind: 'bulb' }]);
  expect(commit.updated).toEqual([
    {
      id: 2,
      kind: 'outlet',
      hardwareId: 'mac-Tree',
      name: 'Tree',
      address: 'light-9',
    },
  ]);
  expect(commit.added).toEqual([
    {
      kind: 'outlet',
      hardwareId: plug.hardwareId,
      name: 'Plug',
      address: 'light-3',
    },
  ]);
});
