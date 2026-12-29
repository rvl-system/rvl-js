import { expect, test } from 'vitest';

import { listHueProblems, toHueStaging } from '../src/common/hueLights.ts';
import type {
  BulbLight,
  HueDevice,
  OutletLight,
  StripLight,
} from '../src/common/messages.ts';
import {
  type FleetBoard,
  listRvlProblems,
  toRvlStaging,
} from '../src/common/rvlLights.ts';
import { listMissingLights, planCommit } from '../src/common/stagedLights.ts';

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
  expect(listRvlProblems(staging.lights, staging.devices)).toEqual([]);
});

test('a strip is out of line when its board has another name or channel', () => {
  const outOfDate = ['Out of date: Left. Use Update Lights under RVL.'];
  const lights = [strip(1, 'Left', 1)];
  const inLine = toRvlStaging(lights, [boardFor('Left', 1)]);
  expect(listRvlProblems(inLine.lights, inLine.devices)).toEqual([]);
  const moved = toRvlStaging(lights, [boardFor('Left', 4)]);
  expect(listRvlProblems(moved.lights, moved.devices)).toEqual(outOfDate);
  const renamed = toRvlStaging(lights, [
    { ...boardFor('Left', 1), nickname: 'Left bar' },
  ]);
  expect(listRvlProblems(renamed.lights, renamed.devices)).toEqual(outOfDate);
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
  expect(listRvlProblems(staging.lights, staging.devices)).toEqual([
    'Channel 3 is used by Left, Right, and unnamed (board-blank). Give each its own channel in RVL Setup.',
    'Channel 5 is used by Middle and Gone. Give each its own channel in RVL Setup.',
  ]);
});

test('a Hue light is out of line when its device has another name or light ID', () => {
  const outOfDate = ['Out of date: Desk. Use Update Lights under Philips Hue.'];
  const lights = [lamp(1, 'Desk', 'light-1')];
  const inLine = toHueStaging(lights, [listed('bulb', 'Desk', 'light-1')]);
  expect(listHueProblems(inLine.lights, inLine.devices)).toEqual([]);
  const paired = toHueStaging(lights, [listed('bulb', 'Desk', 'light-7')]);
  expect(listHueProblems(paired.lights, paired.devices)).toEqual(outOfDate);
  const renamed = toHueStaging(lights, [
    { ...listed('bulb', 'Desk', 'light-1'), name: 'Desk lamp' },
  ]);
  expect(listHueProblems(renamed.lights, renamed.devices)).toEqual(outOfDate);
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
