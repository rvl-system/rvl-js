import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, test } from 'vitest';

import {
  type App,
  BRIDGE_KEY,
  type BridgeDevice,
  bulb,
  loadApp,
  outlet,
} from './harness.ts';

let app: App | undefined;

afterEach(async () => {
  await app?.stop();
  app = undefined;
});

const DESK = bulb(1, 'Desk');
const TREE = outlet(2, 'Christmas Tree');

test("the bridge's three listings are joined into its devices, a plug as an outlet", async () => {
  const pair: BridgeDevice = {
    id: 'device-3',
    name: 'Gradient pair',
    mac: '00:17:88:01:00:00:00:03',
    lights: [
      { id: 'light-3a', dimmable: true },
      { id: 'light-3b', dimmable: true },
    ],
  };
  const bare: BridgeDevice = { ...bulb(4, 'Bare'), mac: undefined };
  app = await loadApp({ bridgeDevices: [TREE, pair, bare, DESK] });
  expect(app.hue.getVendorState()).toEqual({
    address: '192.0.2.1',
    devices: [
      { kind: 'bulb', hardwareId: DESK.mac, lightId: 'light-1', name: 'Desk' },
      {
        kind: 'outlet',
        hardwareId: TREE.mac,
        lightId: 'light-2',
        name: 'Christmas Tree',
      },
    ],
  });
});

test('a failed listing keeps the last one, and is logged once until one works', async () => {
  app = await loadApp({ bridgeDevices: [DESK] });
  const listed = app.hue.getVendorState();
  app.bridge.listingStatus = 503;
  await app.advance(5000);
  await app.advance(5000);
  expect(app.hue.getVendorState()).toEqual(listed);
  expect(app.logged.error.mock.calls).toEqual([
    [
      'Could not list the Philips Hue bridge at 192.0.2.1: It answered /clip/v2/resource/light with 503',
    ],
  ]);
  app.bridge.listingStatus = 200;
  await app.advance(5000);
  expect(app.logged.log).toHaveBeenLastCalledWith(
    'The Philips Hue bridge at 192.0.2.1 answers again'
  );
  expect(app.onHueChange).toHaveBeenCalledTimes(1);
});

test('with no bridge file, Philips Hue is off', async () => {
  app = await loadApp();
  expect(app.hue.getVendorState()).toBeNull();
  expect(app.bridgeFile.readBridgeFile()).toBeUndefined();
});

function writeBridgeFile(loaded: App, text: string): void {
  mkdirSync(loaded.appFolder, { recursive: true });
  writeFileSync(join(loaded.appFolder, 'hue-bridge.json'), text);
}

test.each([
  ['without its key', { address: '192.0.2.1', bridgeId: 'TESTBRIDGE' }],
  [
    'with a name it does not know',
    {
      address: '192.0.2.1',
      bridgeId: 'TESTBRIDGE',
      applicationKey: BRIDGE_KEY,
      key: BRIDGE_KEY,
    },
  ],
])('a bridge file %s is refused', async (_, contents) => {
  app = await loadApp();
  writeBridgeFile(app, JSON.stringify(contents));
  const loaded = app;
  expect(() => loaded.bridgeFile.readBridgeFile()).toThrow(
    'must hold "address", "bridgeId" and "applicationKey", each a string, and nothing else'
  );
});

test.each([
  ['unquoted', BRIDGE_KEY],
  ['in single quotes', `'${BRIDGE_KEY}'`],
])(
  "a malformed bridge file's error holds none of the key, %s",
  async (_, key) => {
    app = await loadApp();
    writeBridgeFile(
      app,
      `{"address": "192.0.2.1", "bridgeId": "TESTBRIDGE", "applicationKey": ${key}}`
    );
    let thrown: unknown;
    try {
      app.bridgeFile.readBridgeFile();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    const { message, cause } = thrown as Error;
    expect(message).toMatch(/hue-bridge\.json is not valid JSON$/);
    expect(message).not.toContain(BRIDGE_KEY.slice(0, 8));
    expect(cause).toBeUndefined();
  }
);

function turnOff(lightId: string, name: string) {
  return { lightId, name, state: { on: false } } as const;
}

test('a burst of states sends the first, then the last after the pause, and drops the rest', async () => {
  app = await loadApp();
  app.bridgeClient.setLightStates([turnOff('light-1', 'Desk')]);
  app.bridgeClient.setLightStates([turnOff('light-2', 'Shelf')]);
  app.bridgeClient.setLightStates([turnOff('light-3', 'Lamp')]);
  const [first] = app.bridge.batches;
  expect(first.body).toEqual([{ id: 'light-1', on: { on: false } }]);
  await app.answerBatch(first);
  // A pause of 100 ms for each light in the batch
  await app.advance(99);
  expect(app.bridge.batches).toHaveLength(1);
  await app.advance(1);
  expect(app.bridge.batches.map(({ body }) => body)).toEqual([
    [{ id: 'light-1', on: { on: false } }],
    [{ id: 'light-3', on: { on: false } }],
  ]);
});

test("a bridge error naming a light is logged with the light's name, and one out of reach is not", async () => {
  app = await loadApp();
  app.bridgeClient.setLightStates([
    turnOff('light-1', 'Desk'),
    turnOff('light-2', 'Christmas Tree'),
  ]);
  await app.answerBatch(app.bridge.batches[0], {
    status: 207,
    body: {
      data: [],
      errors: [
        {
          description: 'device (light) light-1 is unreachable',
          error_code: 'communication_error',
        },
        {
          description: 'light-2: no color to set',
          error_code: 'invalid_value',
        },
      ],
    },
  });
  expect(app.logged.error.mock.calls).toEqual([
    ['Philips Hue light "Christmas Tree": light-2: no color to set'],
  ]);
});

test('a batch whose request fails frees its slot for the next', async () => {
  app = await loadApp();
  app.bridgeClient.setLightStates([turnOff('light-1', 'Desk')]);
  app.bridge.batches[0].reject(new Error('socket hang up'));
  await app.advance(100);
  expect(app.logged.error).toHaveBeenCalledWith(
    'Could not send the Philips Hue lights their states: socket hang up'
  );
  app.bridgeClient.setLightStates([turnOff('light-2', 'Shelf')]);
  expect(app.bridge.batches).toHaveLength(2);
});
