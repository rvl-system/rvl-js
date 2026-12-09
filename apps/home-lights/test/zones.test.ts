import { afterEach, expect, test } from 'vitest';

import { type App, loadApp } from './harness.ts';

let app: App | undefined;

afterEach(async () => {
  await app?.stop();
  app = undefined;
});

test('a taken name is refused on a create and on a rename', async () => {
  app = await loadApp();
  const loaded = app;
  app.zones.createZone('Den');
  expect(() => {
    loaded.zones.createZone('Den');
  }).toThrow('"Den" has already been taken');
  app.zones.createZone('Kitchen');
  const kitchen = app.zones.getZones().find(({ name }) => name === 'Kitchen');
  expect(() => {
    loaded.zones.renameZone(kitchen?.id ?? 0, 'Den');
  }).toThrow('"Den" has already been taken');
});

test('a rename and a power change of a zone already gone are refused', async () => {
  app = await loadApp();
  const loaded = app;
  expect(() => {
    loaded.zones.renameZone(99, 'Den');
  }).toThrow('That zone no longer exists');
  expect(() => {
    loaded.zones.setZonePower(99, true);
  }).toThrow('That zone no longer exists');
});
