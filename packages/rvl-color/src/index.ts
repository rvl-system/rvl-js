// A page, a server and rvl-components all import this, so nothing here may
// load React or Node's modules

export type Color =
  | { type: 'hueSaturation'; hue: number; saturation: number }
  | { type: 'temperature'; temperature: number };

export const HUE_RANGE = { min: 0, max: 360 } as const;
export const SATURATION_RANGE = { min: 0, max: 1 } as const;
// In kelvin
export const TEMPERATURE_RANGE = { min: 2000, max: 6000 } as const;

function roundToChannel(value: number): number {
  return Math.round(Math.min(255, Math.max(0, value)));
}

// For a temperature in TEMPERATURE_RANGE, all of which is under the 6600 K
// where red stops being full. The two curves are Neil Bartlett's fit, from
// his color-temperature package (MIT)
export function convertTemperatureToRgb(temperature: number): {
  red: number;
  green: number;
  blue: number;
} {
  const hundreds = temperature / 100;
  const green =
    -155.25485562709179 -
    0.44596950469579133 * (hundreds - 2) +
    104.49216199393888 * Math.log(hundreds - 2);
  const blue =
    hundreds <= 20
      ? 0
      : -254.76935184120902 +
        0.8274096064007395 * (hundreds - 10) +
        115.67994401066147 * Math.log(hundreds - 10);
  return { red: 255, green: roundToChannel(green), blue: roundToChannel(blue) };
}
