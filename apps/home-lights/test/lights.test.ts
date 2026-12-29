import type { NodeStatus } from 'rvl-node';
import { afterEach, expect, test } from 'vitest';

import { type App, board, bulb, loadApp, outlet } from './harness.ts';

let app: App | undefined;

afterEach(async () => {
  await app?.stop();
  app = undefined;
});

const NO_PICKS = { addHardwareIds: [], deleteLightIds: [] };

const left = (channel: number) => board(2, { nickname: 'Left', channel });
const right = (channel: number) => board(3, { nickname: 'Right', channel });
const middle = (channel: number) => board(5, { nickname: 'Middle', channel });

function readChannels(loaded: App): Record<string, number> {
  return Object.fromEntries(
    loaded.lights
      .getLights()
      .flatMap((light) =>
        light.kind === 'strip' ? [[light.name, light.channel]] : []
      )
  );
}

// Setup's next listing, five seconds on
async function listBoards(loaded: App, statuses: NodeStatus[]): Promise<void> {
  await loaded.advance(5000);
  await loaded.answerListing(statuses);
}

function addEveryBoard(loaded: App, statuses: NodeStatus[]): void {
  loaded.rvl.commitVendorLights({
    addHardwareIds: statuses.map(({ hardwareId }) => hardwareId),
    deleteLightIds: [],
  });
}

test('two strips trade channels in one commit', async () => {
  app = await loadApp({ boards: [left(1), right(2)] });
  addEveryBoard(app, [left(1), right(2)]);
  await listBoards(app, [left(2), right(1)]);
  app.rvl.commitVendorLights(NO_PICKS);
  expect(readChannels(app)).toEqual({ Left: 2, Right: 1 });
});

test('three strips move along a chain in one commit', async () => {
  app = await loadApp({ boards: [left(1), right(2), middle(3)] });
  addEveryBoard(app, [left(1), right(2), middle(3)]);
  await listBoards(app, [left(2), right(3), middle(4)]);
  app.rvl.commitVendorLights(NO_PICKS);
  expect(readChannels(app)).toEqual({ Left: 2, Right: 3, Middle: 4 });
});

test("a replaced board's light is deleted and its replacement added on its channel", async () => {
  app = await loadApp({ boards: [left(1)] });
  addEveryBoard(app, [left(1)]);
  const replacement = board(9, { nickname: 'New Left', channel: 1 });
  // Setup drops the old board after three listings it misses
  for (let listing = 0; listing < 3; listing++) {
    await listBoards(app, [replacement]);
  }
  const [old] = app.lights.getLights();
  app.rvl.commitVendorLights({
    addHardwareIds: [replacement.hardwareId],
    deleteLightIds: [old.id],
  });
  expect(readChannels(app)).toEqual({ 'New Left': 1 });
});

test('two boards on one channel are not saved, in the words the page shows', async () => {
  app = await loadApp({ boards: [left(3), right(3)] });
  const loaded = app;
  expect(() => {
    addEveryBoard(loaded, [left(3), right(3)]);
  }).toThrow('Not saved. Channel 3 is used by Left and Right.');
  expect(app.lights.getLights()).toEqual([]);
});

test('a board to add that is no longer listed is refused', async () => {
  app = await loadApp({ boards: [left(1)] });
  const loaded = app;
  expect(() => {
    loaded.rvl.commitVendorLights({
      addHardwareIds: [board(9).hardwareId],
      deleteLightIds: [],
    });
  }).toThrow('A board to add is no longer listed');
});

test('a bulb takes its new name, and its new light ID, by a commit', async () => {
  const desk = bulb(1, 'Desk');
  app = await loadApp({ bridgeDevices: [desk] });
  app.hue.commitVendorLights({
    addHardwareIds: [desk.mac ?? ''],
    deleteLightIds: [],
  });
  app.bridge.devices = [{ ...desk, name: 'Desk lamp' }];
  await app.advance(5000);
  app.hue.commitVendorLights(NO_PICKS);
  expect(app.lights.getLights()).toMatchObject([
    { kind: 'bulb', name: 'Desk lamp', bridgeLightId: 'light-1' },
  ]);
  // Paired again: a new light ID, which a commit writes without parking
  app.bridge.devices = [
    { ...desk, name: 'Desk lamp', lights: [{ id: 'light-7', dimmable: true }] },
  ];
  await app.advance(5000);
  app.hue.commitVendorLights(NO_PICKS);
  expect(app.lights.getLights()).toMatchObject([
    { kind: 'bulb', name: 'Desk lamp', bridgeLightId: 'light-7' },
  ]);
});

test('an outlet is added as an outlet', async () => {
  const tree = outlet(2, 'Christmas Tree');
  app = await loadApp({ bridgeDevices: [tree] });
  app.hue.commitVendorLights({
    addHardwareIds: [tree.mac ?? ''],
    deleteLightIds: [],
  });
  expect(app.lights.getLights()).toMatchObject([
    {
      kind: 'outlet',
      hardwareId: tree.mac,
      name: 'Christmas Tree',
      bridgeLightId: 'light-2',
      zoneId: null,
    },
  ]);
});

test('a light to add that the bridge no longer lists is refused', async () => {
  app = await loadApp({ bridgeDevices: [bulb(1, 'Desk')] });
  const loaded = app;
  expect(() => {
    loaded.hue.commitVendorLights({
      addHardwareIds: ['00:00:00:00:00:00:00:00'],
      deleteLightIds: [],
    });
  }).toThrow('A light to add is no longer listed');
});

const ROWS: [string, string][] = [
  [
    'a strip with no channel',
    "INSERT INTO lights (kind, hardware_id, name) VALUES ('strip', 'a', 'A')",
  ],
  [
    'a strip with a light ID',
    "INSERT INTO lights (kind, hardware_id, channel, bridge_light_id, name) VALUES ('strip', 'a', 1, 'light-1', 'A')",
  ],
  [
    'a bulb with no light ID',
    "INSERT INTO lights (kind, hardware_id, name) VALUES ('bulb', 'a', 'A')",
  ],
  [
    'a bulb with a channel',
    "INSERT INTO lights (kind, hardware_id, channel, bridge_light_id, name) VALUES ('bulb', 'a', 1, 'light-1', 'A')",
  ],
  [
    'an outlet with a channel and no light ID',
    "INSERT INTO lights (kind, hardware_id, channel, name) VALUES ('outlet', 'a', 1, 'A')",
  ],
];

test.each(ROWS)(
  "the lights table refuses %s by its row's check",
  async (_, sql) => {
    app = await loadApp();
    const database = app.database.getDatabase();
    expect(() => {
      database.exec(sql);
    }).toThrow('CHECK constraint failed');
  }
);

test('the lights table refuses a hardware ID stored twice, across kinds', async () => {
  app = await loadApp();
  const database = app.database.getDatabase();
  database.exec(
    "INSERT INTO lights (kind, hardware_id, channel, name) VALUES ('strip', 'a', 1, 'A')"
  );
  expect(() => {
    database.exec(
      "INSERT INTO lights (kind, hardware_id, bridge_light_id, name) VALUES ('bulb', 'a', 'light-1', 'A')"
    );
  }).toThrow('UNIQUE constraint failed: lights.hardware_id');
});

test("a light's zone is refused when the zone or the light is gone", async () => {
  app = await loadApp({ boards: [left(1)] });
  addEveryBoard(app, [left(1)]);
  const [light] = app.lights.getLights();
  const loaded = app;
  expect(() => {
    loaded.lights.setLightZone(light.id, 99);
  }).toThrow('That zone no longer exists');
  expect(() => {
    loaded.lights.setLightZone(99, null);
  }).toThrow('That light no longer exists');
});

test('a deleted zone leaves its lights in no zone', async () => {
  app = await loadApp({ boards: [left(1)] });
  addEveryBoard(app, [left(1)]);
  app.zones.createZone('Den');
  const [zone] = app.zones.getZones();
  const [light] = app.lights.getLights();
  app.lights.setLightZone(light.id, zone.id);
  app.zones.deleteZone(zone.id);
  expect(app.lights.getLights()).toMatchObject([
    { id: light.id, zoneId: null },
  ]);
});

test('a commit that brings a light in line keeps its zone', async () => {
  app = await loadApp({ boards: [left(1)] });
  addEveryBoard(app, [left(1)]);
  app.zones.createZone('Den');
  const [zone] = app.zones.getZones();
  const [light] = app.lights.getLights();
  app.lights.setLightZone(light.id, zone.id);
  await listBoards(app, [board(2, { nickname: 'Left bar', channel: 4 })]);
  app.rvl.commitVendorLights(NO_PICKS);
  expect(app.lights.getLights()).toMatchObject([
    { id: light.id, name: 'Left bar', channel: 4, zoneId: zone.id },
  ]);
});
