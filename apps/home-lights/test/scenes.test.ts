import { afterEach, expect, test } from 'vitest';

import type { Light } from '../src/common/messages.ts';
import type { PatternDraft } from '../src/common/patterns.ts';
import { type App, board, bulb, loadApp, outlet } from './harness.ts';

let app: App | undefined;

afterEach(async () => {
  await app?.stop();
  app = undefined;
});

const SHELF = board(2, { nickname: 'Shelf', channel: 1 });
const DESK = bulb(1, 'Desk');
const TREE = outlet(2, 'Christmas Tree');

const RED: PatternDraft = {
  name: 'Red',
  type: 'solid',
  color: { type: 'hueSaturation', hue: 0, saturation: 1 },
};
const SLOW_PULSE: PatternDraft = {
  name: 'Slow Pulse',
  type: 'pulse',
  rate: 2,
  color: { type: 'hueSaturation', hue: 0, saturation: 1 },
};

// A strip, a bulb and an outlet, all in the Den, beside an empty Kitchen,
// with the patterns Red and Slow Pulse beside the built-in On
async function loadWithLights() {
  const loaded = await loadApp({
    boards: [SHELF],
    bridgeDevices: [DESK, TREE],
  });
  loaded.rvl.commitVendorLights({
    addHardwareIds: [SHELF.hardwareId],
    deleteLightIds: [],
  });
  loaded.hue.commitVendorLights({
    addHardwareIds: [DESK.mac ?? '', TREE.mac ?? ''],
    deleteLightIds: [],
  });
  loaded.zones.createZone('Den');
  loaded.zones.createZone('Kitchen');
  const [den, kitchen] = loaded.zones.getZones();
  for (const light of loaded.lights.getLights()) {
    loaded.lights.setLightZone(light.id, den.id);
  }
  loaded.patterns.createPattern(RED);
  loaded.patterns.createPattern(SLOW_PULSE);
  const [on, red, slowPulse] = loaded.patterns.getPatterns();
  function findLight(kind: Light['kind']): Light {
    const found = loaded.lights
      .getLights()
      .find((light) => light.kind === kind);
    if (found === undefined) {
      throw new Error(`No ${kind} was added`);
    }
    return found;
  }
  return {
    loaded,
    den,
    kitchen,
    strip: findLight('strip'),
    lamp: findLight('bulb'),
    tree: findLight('outlet'),
    on,
    red,
    slowPulse,
  };
}

test('a taken name is refused within a zone and allowed in another', async () => {
  const { loaded, den, kitchen } = await loadWithLights();
  app = loaded;
  loaded.scenes.createScene(den.id, 'Evening', []);
  expect(() => {
    loaded.scenes.createScene(den.id, 'Evening', []);
  }).toThrow('"Evening" has already been taken');
  loaded.scenes.createScene(kitchen.id, 'Evening', []);
  expect(loaded.scenes.getScenes()).toHaveLength(2);
});

test("a light of another zone is refused, in the table's words", async () => {
  const { loaded, kitchen, strip, red } = await loadWithLights();
  app = loaded;
  expect(() => {
    loaded.scenes.createScene(kitchen.id, 'Evening', [
      { lightId: strip.id, patternId: red.id },
    ]);
  }).toThrow('A light of the scene is no longer in its zone');
  expect(loaded.scenes.getScenes()).toEqual([]);
});

test('an update and a select of a scene already gone are refused', async () => {
  app = await loadApp();
  const loaded = app;
  expect(() => {
    loaded.scenes.updateScene(99, 'Evening', []);
  }).toThrow('That scene no longer exists');
  expect(() => {
    loaded.scenes.selectScene(99);
  }).toThrow('That scene no longer exists');
});

test("a moved light leaves its old zone's scenes", async () => {
  const { loaded, den, kitchen, strip, lamp, red } = await loadWithLights();
  app = loaded;
  loaded.scenes.createScene(den.id, 'Evening', [
    { lightId: strip.id, patternId: red.id },
    { lightId: lamp.id, patternId: red.id },
  ]);
  loaded.lights.setLightZone(strip.id, kitchen.id);
  expect(loaded.scenes.getScenes()).toMatchObject([
    {
      name: 'Evening',
      lightPatterns: [{ lightId: lamp.id, patternId: red.id }],
    },
  ]);
});

test('a deleted pattern leaves the scenes that gave it, with its lights off', async () => {
  const { loaded, den, strip, lamp, red, slowPulse } = await loadWithLights();
  app = loaded;
  loaded.scenes.createScene(den.id, 'Evening', [
    { lightId: strip.id, patternId: slowPulse.id },
    { lightId: lamp.id, patternId: red.id },
  ]);
  loaded.patterns.deletePattern(slowPulse.id);
  expect(loaded.scenes.getScenes()).toMatchObject([
    {
      name: 'Evening',
      lightPatterns: [{ lightId: lamp.id, patternId: red.id }],
    },
  ]);
});

test('a deleted zone takes its scenes with it', async () => {
  const { loaded, den, kitchen, red, strip } = await loadWithLights();
  app = loaded;
  loaded.scenes.createScene(den.id, 'Evening', [
    { lightId: strip.id, patternId: red.id },
  ]);
  loaded.scenes.createScene(kitchen.id, 'Morning', []);
  loaded.zones.deleteZone(den.id);
  expect(loaded.scenes.getScenes()).toMatchObject([{ name: 'Morning' }]);
});

test.each([
  [
    'a bulb given a pattern that is not solid',
    'lamp',
    'slowPulse',
    '"Desk" can\'t use the pattern "Slow Pulse"',
  ],
  [
    'an outlet given a solid pattern',
    'tree',
    'red',
    '"Christmas Tree" can\'t use the pattern "Red"',
  ],
  ['a strip given On', 'strip', 'on', '"Shelf" can\'t use the pattern "On"'],
  ['a bulb given On', 'lamp', 'on', '"Desk" can\'t use the pattern "On"'],
] as const)(
  '%s is refused in one sentence',
  async (_, lightKey, patternKey, words) => {
    const loadedWithLights = await loadWithLights();
    app = loadedWithLights.loaded;
    const light = loadedWithLights[lightKey];
    const pattern = loadedWithLights[patternKey];
    expect(() => {
      loadedWithLights.loaded.patternChecks.refusePatternsLightsCantUse([
        { lightId: light.id, patternId: pattern.id },
      ]);
    }).toThrow(words);
  }
);

test('each kind is allowed the patterns its rule gives it', async () => {
  const { loaded, strip, lamp, tree, on, red, slowPulse } =
    await loadWithLights();
  app = loaded;
  expect(() => {
    loaded.patternChecks.refusePatternsLightsCantUse([
      { lightId: strip.id, patternId: slowPulse.id },
      { lightId: lamp.id, patternId: red.id },
      { lightId: tree.id, patternId: on.id },
    ]);
  }).not.toThrow();
});
