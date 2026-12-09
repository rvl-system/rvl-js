import { expect, test } from 'vitest';

// eslint-disable-next-line import-integrity/no-entry-point-imports -- rvl-color is one file, its entry point, and a separate file just to satisfy this rule doesn't make sense
import { convertRgbToXy, convertTemperatureToMirek } from '../src/index.ts';

type Rgb = Parameters<typeof convertRgbToXy>[0];

// sRGB's primaries and white point as the standard publishes them, so a case
// can't agree with a wrong matrix
const SRGB_POINTS: [string, Rgb, { x: number; y: number }][] = [
  ['red', { red: 255, green: 0, blue: 0 }, { x: 0.64, y: 0.33 }],
  ['green', { red: 0, green: 255, blue: 0 }, { x: 0.3, y: 0.6 }],
  ['blue', { red: 0, green: 0, blue: 255 }, { x: 0.15, y: 0.06 }],
  ['white', { red: 255, green: 255, blue: 255 }, { x: 0.3127, y: 0.329 }],
];

test.each(SRGB_POINTS)("%s lands on sRGB's own xy", (_, rgb, expected) => {
  const { x, y } = convertRgbToXy(rgb);
  expect(x).toBeCloseTo(expected.x, 3);
  expect(y).toBeCloseTo(expected.y, 3);
});

test('xy is given to four places', () => {
  const { x, y } = convertRgbToXy({ red: 200, green: 120, blue: 40 });
  expect(Math.round(x * 10_000) / 10_000).toBe(x);
  expect(Math.round(y * 10_000) / 10_000).toBe(y);
});

test('black has no xy', () => {
  expect(() => convertRgbToXy({ red: 0, green: 0, blue: 0 })).toThrow(
    'Black has no xy'
  );
});

test.each([
  [2000, 500],
  [2700, 370],
  [4000, 250],
  [6000, 167],
])('%i K is %i mirek, rounded', (temperature, mirek) => {
  expect(convertTemperatureToMirek(temperature)).toBe(mirek);
});
