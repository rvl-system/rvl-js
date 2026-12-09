import { afterEach, expect, test } from 'vitest';

import { SOLID_FOR_BULBS } from '../src/common/lightKinds.ts';
import type { PatternDraft } from '../src/common/patterns.ts';
import { type App, board, bulb, loadApp } from './harness.ts';

let app: App | undefined;

afterEach(async () => {
  await app?.stop();
  app = undefined;
});

function solid(name: string): PatternDraft {
  return {
    name,
    type: 'solid',
    color: { type: 'hueSaturation', hue: 0, saturation: 1 },
  };
}

function findPattern(loaded: App, name: string) {
  const found = loaded.patterns
    .getPatterns()
    .find((pattern) => pattern.name === name);
  if (found === undefined) {
    throw new Error(`No pattern named ${name}`);
  }
  return found;
}

test('a taken name is refused on a create and on an edit', async () => {
  app = await loadApp();
  const loaded = app;
  app.patterns.createPattern(solid('Red'));
  expect(() => {
    loaded.patterns.createPattern(solid('Red'));
  }).toThrow('"Red" has already been taken');
  app.patterns.createPattern(solid('Blue'));
  const blue = findPattern(app, 'Blue');
  expect(() => {
    loaded.patterns.updatePattern(blue.id, solid('Red'));
  }).toThrow('"Red" has already been taken');
});

test('an edit of a pattern already gone is refused', async () => {
  app = await loadApp();
  const loaded = app;
  expect(() => {
    loaded.patterns.updatePattern(99, solid('Red'));
  }).toThrow('That pattern no longer exists');
});

test('an ID is not handed out again after its row is deleted', async () => {
  app = await loadApp();
  app.patterns.createPattern(solid('Red'));
  const red = findPattern(app, 'Red');
  app.patterns.deletePattern(red.id);
  app.patterns.createPattern(solid('Blue'));
  expect(findPattern(app, 'Blue').id).toBeGreaterThan(red.id);
});

test('a fresh database holds the On pattern alone', async () => {
  app = await loadApp();
  expect(app.patterns.getPatterns()).toEqual([
    { id: 1, name: 'On', type: 'on' },
  ]);
});

test('the On pattern is kept by its triggers, in their words', async () => {
  app = await loadApp();
  const loaded = app;
  expect(() => {
    loaded.patterns.updatePattern(1, solid('On'));
  }).toThrow("The On pattern can't be changed");
  expect(() => {
    loaded.patterns.deletePattern(1);
  }).toThrow("The On pattern can't be deleted");
  expect(app.patterns.getPatterns()).toEqual([
    { id: 1, name: 'On', type: 'on' },
  ]);
});

test('no other pattern can be named On', async () => {
  app = await loadApp();
  const loaded = app;
  expect(() => {
    loaded.patterns.createPattern(solid('On'));
  }).toThrow('"On" has already been taken');
});

test("a pattern a bulb uses can't change to another type, in the drawer's words", async () => {
  const desk = bulb(1, 'Desk');
  app = await loadApp({
    boards: [board(2, { channel: 1 })],
    bridgeDevices: [desk],
  });
  app.hue.commitVendorLights({
    addHardwareIds: [desk.mac ?? ''],
    deleteLightIds: [],
  });
  app.rvl.commitVendorLights({
    addHardwareIds: [board(2).hardwareId],
    deleteLightIds: [],
  });
  app.zones.createZone('Den');
  const [zone] = app.zones.getZones();
  for (const light of app.lights.getLights()) {
    app.lights.setLightZone(light.id, zone.id);
  }
  app.patterns.createPattern(solid('Red'));
  app.patterns.createPattern(solid('Green'));
  const red = findPattern(app, 'Red');
  const green = findPattern(app, 'Green');
  const lights = app.lights.getLights();
  const strip = lights.find(({ kind }) => kind === 'strip');
  const lamp = lights.find(({ kind }) => kind === 'bulb');
  if (strip === undefined || lamp === undefined) {
    throw new Error('A strip and a bulb were not both added');
  }
  app.scenes.createScene(zone.id, 'Evening', [
    { lightId: lamp.id, patternId: red.id },
    { lightId: strip.id, patternId: green.id },
  ]);
  const loaded = app;
  expect(() => {
    loaded.patternChecks.refuseTypeLightsCantUse(red.id, 'pulse');
  }).toThrow(SOLID_FOR_BULBS);
  expect(() => {
    loaded.patternChecks.refuseTypeLightsCantUse(red.id, 'solid');
  }).not.toThrow();
  expect(() => {
    loaded.patternChecks.refuseTypeLightsCantUse(green.id, 'wave');
  }).not.toThrow();
});
