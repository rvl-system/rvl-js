import {
  convertColorToRgb,
  convertRgbToXy,
  convertTemperatureToMirek,
} from 'rvl-color';
import { afterEach, expect, test } from 'vitest';

import type { Pattern, PatternDraft } from '../src/common/patterns.ts';
import { buildPatternScene } from '../src/server/devices/rvl/patternScenes.ts';
import { type App, board, bulb, loadApp, outlet } from './harness.ts';

let app: App | undefined;

afterEach(async () => {
  await app?.stop();
  app = undefined;
});

const RED_COLOR = { type: 'hueSaturation', hue: 0, saturation: 1 } as const;
const WARM_COLOR = { type: 'temperature', temperature: 2700 } as const;

// Every light added, all in the Den, and a scene there giving each light its
// pattern, selected so the Den is on
function lightScene(
  loaded: App,
  patterns: PatternDraft[],
  pick: (lightName: string) => string | undefined
) {
  for (const pattern of patterns) {
    loaded.patterns.createPattern(pattern);
  }
  loaded.zones.createZone('Den');
  const [den] = loaded.zones.getZones();
  const lights = loaded.lights.getLights();
  for (const light of lights) {
    loaded.lights.setLightZone(light.id, den.id);
  }
  const byName = loaded.patterns.getPatterns();
  loaded.scenes.createScene(
    den.id,
    'Evening',
    lights.flatMap((light) => {
      const patternName = pick(light.name);
      const pattern = byName.find(({ name }) => name === patternName);
      return pattern === undefined
        ? []
        : [{ lightId: light.id, patternId: pattern.id }];
    })
  );
  const [scene] = loaded.scenes.getScenes();
  loaded.scenes.selectScene(scene.id);
  return den;
}

test('a state lights the channels its strips are given and turns every other channel off', async () => {
  const shelf = board(2, { nickname: 'Shelf', channel: 1 });
  const desk = board(3, { nickname: 'Desk strip', channel: 2 });
  app = await loadApp({ boards: [shelf, desk] });
  app.rvl.commitVendorLights({
    addHardwareIds: [shelf.hardwareId, desk.hardwareId],
    deleteLightIds: [],
  });
  lightScene(app, [{ name: 'Red', type: 'solid', color: RED_COLOR }], (name) =>
    name === 'Shelf' ? 'Red' : undefined
  );
  app.refresh.refreshLights(app.getState());
  const red = app.patterns.getPatterns().find(({ name }) => name === 'Red');
  if (red === undefined) {
    throw new Error('Red was not made');
  }
  expect([...app.readChannels()].sort(([a], [b]) => a - b)).toEqual([
    [0, 'off'],
    [1, buildPatternScene(red)],
    [2, 'off'],
    [3, 'off'],
    [4, 'off'],
    [5, 'off'],
    [6, 'off'],
    [7, 'off'],
  ]);
});

test('a zone switched off turns its strips off', async () => {
  const shelf = board(2, { nickname: 'Shelf', channel: 1 });
  app = await loadApp({ boards: [shelf] });
  app.rvl.commitVendorLights({
    addHardwareIds: [shelf.hardwareId],
    deleteLightIds: [],
  });
  const den = lightScene(
    app,
    [{ name: 'Red', type: 'solid', color: RED_COLOR }],
    () => 'Red'
  );
  app.zones.setZonePower(den.id, false);
  app.refresh.refreshLights(app.getState());
  expect(app.readChannels().get(1)).toBe('off');
});

const SCENES: [Pattern, number, number | undefined][] = [
  [{ id: 2, name: 'Red', type: 'solid', color: RED_COLOR }, 1, undefined],
  [
    { id: 3, name: 'Pulse', type: 'pulse', rate: 4, color: RED_COLOR },
    1,
    undefined,
  ],
  [
    { id: 4, name: 'Rainbow', type: 'rainbow', rate: 4, distancePeriod: 48 },
    1,
    48,
  ],
  [{ id: 5, name: 'Cycle', type: 'colorCycle', rate: 4 }, 1, undefined],
  [
    {
      id: 6,
      name: 'Wave',
      type: 'wave',
      rate: 4,
      distancePeriod: 64,
      waveColor: RED_COLOR,
      foregroundColor: WARM_COLOR,
      backgroundColor: { type: 'hueSaturation', hue: 240, saturation: 1 },
    },
    3,
    64,
  ],
];

test.each(SCENES)(
  'a strip is sent $type as a scene of its layers and its spacing',
  (pattern, layers, distancePeriod) => {
    const scene = buildPatternScene(pattern);
    expect(scene.animations).toHaveLength(layers);
    expect(scene.distancePeriod).toBe(distancePeriod);
  }
);

test.each(SCENES.filter(([pattern]) => 'rate' in pattern))(
  "a strip's $type scene follows its rate",
  (pattern) => {
    expect(buildPatternScene({ ...pattern, rate: 8 } as Pattern)).not.toEqual(
      buildPatternScene(pattern)
    );
  }
);

test('a strip given On is a bug, and throws', () => {
  expect(() => buildPatternScene({ id: 1, name: 'On', type: 'on' })).toThrow(
    'A strip has the On pattern'
  );
});

test('a bulb is sent a color as xy, at full brightness', async () => {
  app = await loadApp({ bridgeDevices: [bulb(1, 'Desk')] });
  app.hue.commitVendorLights({
    addHardwareIds: [bulb(1, 'Desk').mac ?? ''],
    deleteLightIds: [],
  });
  lightScene(
    app,
    [{ name: 'Red', type: 'solid', color: RED_COLOR }],
    () => 'Red'
  );
  expect(await app.refreshAndReadBatch()).toEqual([
    {
      id: 'light-1',
      on: { on: true },
      dimming: { brightness: 100 },
      color: { xy: convertRgbToXy(convertColorToRgb(RED_COLOR)) },
    },
  ]);
});

test('a bulb is sent a white as its temperature in mirek', async () => {
  app = await loadApp({ bridgeDevices: [bulb(1, 'Desk')] });
  app.hue.commitVendorLights({
    addHardwareIds: [bulb(1, 'Desk').mac ?? ''],
    deleteLightIds: [],
  });
  lightScene(
    app,
    [{ name: 'Warm', type: 'solid', color: WARM_COLOR }],
    () => 'Warm'
  );
  expect(await app.refreshAndReadBatch()).toEqual([
    {
      id: 'light-1',
      on: { on: true },
      dimming: { brightness: 100 },
      color_temperature: { mirek: convertTemperatureToMirek(2700) },
    },
  ]);
});

test('a bulb whose zone is off is sent off', async () => {
  app = await loadApp({ bridgeDevices: [bulb(1, 'Desk')] });
  app.hue.commitVendorLights({
    addHardwareIds: [bulb(1, 'Desk').mac ?? ''],
    deleteLightIds: [],
  });
  const den = lightScene(
    app,
    [{ name: 'Red', type: 'solid', color: RED_COLOR }],
    () => 'Red'
  );
  app.zones.setZonePower(den.id, false);
  expect(await app.refreshAndReadBatch()).toEqual([
    { id: 'light-1', on: { on: false } },
  ]);
});

test('an added bulb in no zone is sent off', async () => {
  app = await loadApp({ bridgeDevices: [bulb(1, 'Desk')] });
  app.hue.commitVendorLights({
    addHardwareIds: [bulb(1, 'Desk').mac ?? ''],
    deleteLightIds: [],
  });
  expect(await app.refreshAndReadBatch()).toEqual([
    { id: 'light-1', on: { on: false } },
  ]);
});

test('an outlet its scene sets On is sent on with nothing else, and off when its zone is', async () => {
  const tree = outlet(2, 'Christmas Tree');
  app = await loadApp({ bridgeDevices: [tree] });
  app.hue.commitVendorLights({
    addHardwareIds: [tree.mac ?? ''],
    deleteLightIds: [],
  });
  const den = lightScene(app, [], () => 'On');
  expect(await app.refreshAndReadBatch()).toEqual([
    { id: 'light-2', on: { on: true } },
  ]);
  app.zones.setZonePower(den.id, false);
  expect(await app.refreshAndReadBatch()).toEqual([
    { id: 'light-2', on: { on: false } },
  ]);
});
