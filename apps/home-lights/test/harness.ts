import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';

import fastifyWebsocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import type { AnimationParameters, NodeStatus } from 'rvl-node';
import type * as RvlNodeMock from 'rvl-node/testMock';
import { vi } from 'vitest';

import type { State } from '../src/common/messages.ts';

type BridgeAnswer = { status: number; body: unknown };

// A device the fake bridge lists: its lights, and its MAC, which a device
// can lack
export type BridgeDevice = {
  id: string;
  name: string;
  mac: string | undefined;
  lights: { id: string; dimmable: boolean }[];
};

type Batch = {
  body: unknown;
  resolve: (answer: BridgeAnswer) => void;
  reject: (error: Error) => void;
};

// The fake bridge behind the app's HTTPS module, hoisted so the mock's
// factory can reach it. A mock keeps its first module through a reset, so
// this state is cleared by each load. A listing is answered at once, from
// the devices, and a batch is held for the case to answer
const bridge = vi.hoisted(() => {
  const ok = (body: unknown) => Promise.resolve({ status: 200, body });
  const state = {
    devices: [] as BridgeDevice[],
    listingStatus: 200,
    batches: [] as Batch[],
    reset(): void {
      state.devices = [];
      state.listingStatus = 200;
      state.batches.length = 0;
    },
    request(method: string, path: string, body?: unknown) {
      if (method === 'PUT') {
        return new Promise<BridgeAnswer>((resolve, reject) => {
          state.batches.push({ body, resolve, reject });
        });
      }
      if (state.listingStatus !== 200) {
        return Promise.resolve({ status: state.listingStatus, body: {} });
      }
      switch (path) {
        case '/clip/v2/resource/light':
          return ok({
            data: state.devices.flatMap((device) =>
              device.lights.map((light) => ({
                id: light.id,
                owner: { rid: device.id },
                ...(light.dimmable ? { dimming: { brightness: 100 } } : {}),
              }))
            ),
          });
        case '/clip/v2/resource/device':
          return ok({
            data: state.devices.map(({ id, name }) => ({
              id,
              metadata: { name },
            })),
          });
        case '/clip/v2/resource/zigbee_connectivity':
          return ok({
            data: state.devices.flatMap(({ id, mac }) =>
              mac === undefined
                ? []
                : [{ owner: { rid: id }, mac_address: mac }]
            ),
          });
        default:
          return Promise.resolve({ status: 404, body: {} });
      }
    },
  };
  return state;
});

vi.mock('../src/server/devices/hue/bridge/bridgeRequest.ts', () => ({
  openBridgeConnection: () => undefined,
  requestFromBridge: (method: string, path: string, body?: unknown) =>
    bridge.request(method, path, body),
}));

export function board(
  deviceId: number,
  overrides: Partial<NodeStatus> = {}
): NodeStatus {
  return {
    deviceId,
    hardwareId: `24:dc:c3:00:00:${deviceId.toString(16).padStart(2, '0')}`,
    capabilities: {
      channel: true,
      brightness: true,
      pixelCount: true,
      colorOrder: true,
      statusLedBrightness: true,
      nickname: true,
      currentLimit: true,
      pixelOffset: true,
      direction: true,
    },
    channel: 0,
    brightness: 255,
    pixelCount: 300,
    colorOrder: 'GRB',
    statusLedBrightness: 60,
    nickname: '',
    currentLimit: 1500,
    pixelOffset: 0,
    direction: 'forward',
    ...overrides,
  };
}

export function bulb(n: number, name: string): BridgeDevice {
  return {
    id: `device-${String(n)}`,
    name,
    mac: `00:17:88:01:00:00:00:${n.toString(16).padStart(2, '0')}`,
    lights: [{ id: `light-${String(n)}`, dimmable: true }],
  };
}

export function outlet(n: number, name: string): BridgeDevice {
  return {
    ...bulb(n, name),
    lights: [{ id: `light-${String(n)}`, dimmable: false }],
  };
}

export const BRIDGE_KEY = 'made-up-application-key';

// setImmediate is real, so this runs every microtask the app has queued
function flush(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

type LoadOptions = {
  // RVL is on with these, Setup's first listing
  boards?: NodeStatus[];
  // Philips Hue is on with these, the bridge's first listing
  bridgeDevices?: BridgeDevice[];
};

// A fresh app for one case: a temporary HOME holding its database, the
// modules loaded anew, and each vendor started as asked, its first listing
// in. Fake timers go on once Fastify is up, so it started on real ones
export async function loadApp({ boards, bridgeDevices }: LoadOptions = {}) {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  const logged = {
    log: vi.spyOn(console, 'log').mockImplementation(() => undefined),
    warn: vi.spyOn(console, 'warn').mockImplementation(() => undefined),
    error: vi.spyOn(console, 'error').mockImplementation(() => undefined),
  };
  bridge.reset();
  const home = mkdtempSync(join(tmpdir(), 'home-lights-test-'));
  vi.stubEnv('HOME', home);
  const appFolder = join(home, '.homelights');
  if (bridgeDevices !== undefined) {
    mkdirSync(appFolder);
    writeFileSync(
      join(appFolder, 'hue-bridge.json'),
      JSON.stringify({
        address: '192.0.2.1',
        bridgeId: 'TESTBRIDGE',
        applicationKey: BRIDGE_KEY,
      })
    );
    bridge.devices = bridgeDevices;
  }

  vi.resetModules();
  vi.doMock('rvl-node', () => import('rvl-node/testMock'));
  const rvlNode: typeof RvlNodeMock = await import('rvl-node/testMock');
  const database = await import('../src/server/database.ts');
  // A HOME that didn't reach homedir(), as in a worker thread, would put the
  // cases in the real ~/.homelights
  if (!database.APP_FOLDER.startsWith(home + sep)) {
    throw new Error(
      `The app's folder is ${database.APP_FOLDER}, outside the case's HOME`
    );
  }
  const lights = await import('../src/server/lights.ts');
  const zones = await import('../src/server/zones.ts');
  const scenes = await import('../src/server/scenes.ts');
  const patterns = await import('../src/server/patterns.ts');
  const patternChecks = await import('../src/server/patternChecks.ts');
  const settings = await import('../src/server/settings.ts');
  const refresh = await import('../src/server/devices/refresh.ts');
  const rvl = await import('../src/server/devices/rvl/index.ts');
  const hue = await import('../src/server/devices/hue/index.ts');
  const bridgeClient =
    await import('../src/server/devices/hue/bridge/index.ts');
  const bridgeFile = await import('../src/server/devices/hue/bridgeFile.ts');
  database.openDatabase();

  let server: FastifyInstance | undefined;
  const onFleetError = vi.fn<(error: Error) => void>();
  if (boards !== undefined) {
    server = Fastify({ logger: false });
    await server.register(fastifyWebsocket);
    rvl.startVendor({ server, networkInterface: 'test0', onFleetError });
    await server.ready();
  }
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'performance',
    ],
    fakeNodeBuiltins: true,
  });

  async function advance(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    await flush();
  }

  // Setup's latest request for the boards, answered as a listing
  async function answerListing(statuses: NodeStatus[]): Promise<void> {
    const listing = rvlNode.listCalls('getNodes').at(-1);
    if (listing === undefined) {
      throw new Error('Setup has not asked for the boards');
    }
    listing.resolve(statuses);
    await flush();
  }

  if (boards !== undefined) {
    rvlNode.joinFleet(4);
    await flush();
    await answerListing(boards);
  }
  const onHueChange = vi.fn<() => void>();
  if (bridgeDevices !== undefined) {
    hue.startVendor({ onChange: onHueChange });
    await flush();
  }

  // As the server reads it for the pages and the refresh
  function getState(): State {
    return {
      settings: settings.getSettings(),
      rvlEnabled: rvl.getVendorState(),
      hueBridge: hue.getVendorState(),
      zones: zones.getZones(),
      scenes: scenes.getScenes(),
      lights: lights.getLights(),
      patterns: patterns.getPatterns(),
    };
  }

  // What each channel was sent last: off, or a scene
  function readChannels(): Map<number, 'off' | AnimationParameters> {
    const sent = new Map<number, 'off' | AnimationParameters>();
    for (const call of [
      ...rvlNode.listCalls('setOff'),
      ...rvlNode.listCalls('setAnimationParameters'),
    ]) {
      const [channel, parameters] = call.args as [number, AnimationParameters];
      sent.set(channel, call.name === 'setOff' ? 'off' : parameters);
    }
    return sent;
  }

  async function answerBatch(
    batch: Batch,
    answer: BridgeAnswer = { status: 200, body: { data: [], errors: [] } }
  ): Promise<void> {
    batch.resolve(answer);
    await flush();
  }

  // A refresh's batch, once any batch before it is answered and its pause
  // is over, so the refresh is sent and not held
  async function refreshAndReadBatch(): Promise<unknown> {
    for (const batch of bridge.batches) {
      await answerBatch(batch);
    }
    await advance(10_000);
    const before = bridge.batches.length;
    refresh.refreshLights(getState());
    await flush();
    const sent = bridge.batches.at(-1);
    if (bridge.batches.length === before || sent === undefined) {
      throw new Error('The refresh sent no batch');
    }
    return sent.body;
  }

  async function stop(): Promise<void> {
    vi.useRealTimers();
    await server?.close();
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true, force: true });
    vi.restoreAllMocks();
  }

  return {
    home,
    appFolder,
    database,
    lights,
    zones,
    scenes,
    patterns,
    patternChecks,
    refresh,
    rvl,
    hue,
    bridgeClient,
    bridgeFile,
    rvlNode,
    bridge,
    logged,
    onFleetError,
    onHueChange,
    flush,
    advance,
    answerListing,
    answerBatch,
    getState,
    readChannels,
    refreshAndReadBatch,
    stop,
  };
}

export type App = Awaited<ReturnType<typeof loadApp>>;
