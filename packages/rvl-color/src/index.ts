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

// A screen color, each channel 0 to 255 as sRGB encodes it
export type Rgb = { red: number; green: number; blue: number };

// For a temperature in TEMPERATURE_RANGE, all of which is under the 6600 K
// where red stops being full. The two curves are Neil Bartlett's fit, from
// his color-temperature package (MIT)
function convertTemperatureToRgb(temperature: number): Rgb {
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

// The color its swatch shows: a hue and a saturation at full value, or a
// white by its temperature
export function convertColorToRgb(color: Color): Rgb {
  if (color.type === 'temperature') {
    return convertTemperatureToRgb(color.temperature);
  }
  const { hue, saturation } = color;
  const convertChannel = (offset: number) => {
    const sector = (offset + hue / 60) % 6;
    const drop = Math.max(0, Math.min(sector, 4 - sector, 1));
    return roundToChannel(255 * (1 - saturation * drop));
  };
  return {
    red: convertChannel(5),
    green: convertChannel(3),
    blue: convertChannel(1),
  };
}

// A color's place on the CIE chart, each 0 to 1, as a Philips Hue bulb takes
// one
export type Xy = { x: number; y: number };

const XY_PLACES = 10_000;

// sRGB's own conversion, which Signify's "Color Conversion Formulas" gives in
// its prose, so a bulb shows what the screen shows. Its SDK extract's wider
// matrix would show a bulb more saturated than the swatch. Black has no
// place on the chart, and no swatch is black
export function convertRgbToXy(rgb: Rgb): Xy {
  const [red, green, blue] = [rgb.red, rgb.green, rgb.blue].map(
    (channel) => decodeChannel(channel) / 255
  );
  const x = red * 0.4124 + green * 0.3576 + blue * 0.1805;
  const y = red * 0.2126 + green * 0.7152 + blue * 0.0722;
  const z = red * 0.0193 + green * 0.1192 + blue * 0.9505;
  const sum = x + y + z;
  if (sum === 0) {
    throw new Error('Black has no xy');
  }
  const round = (value: number) =>
    Math.round((value / sum) * XY_PLACES) / XY_PLACES;
  return { x: round(x), y: round(y) };
}

// A white's temperature in mirek, the unit a Philips Hue bulb takes it in.
// Each bulb turns it into light by its own conversion
export function convertTemperatureToMirek(temperature: number): number {
  return Math.round(1_000_000 / temperature);
}

// A color in the space the firmware renders in, FastLED's hsv2rgb_spectrum,
// each component an integer from 0 to 255
type FirmwareColor = { hue: number; saturation: number; value: number };

const SECTION_SIZE = 64;

// To linear light, since a strip's output is linear in its drive
function decodeChannel(channel: number): number {
  const encoded = channel / 255;
  const linear =
    encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4;
  return linear * 255;
}

// The firmware puts a floor of white under all three channels and splits the
// rest between two of them, one falling as the next rises through each third
// of the hue range. This inverts that, so a strip shows the screen's color
// as nearly as it can
export function convertRgbToFirmwareColor({
  red,
  green,
  blue,
}: Rgb): FirmwareColor {
  const channels = [red, green, blue].map(decodeChannel);
  const floor = Math.min(...channels);
  // Each third leaves one channel at the floor: blue, then red, then green
  const section = (channels.indexOf(floor) + 1) % 3;
  const falling = channels[section] - floor;
  const rising = channels[(section + 1) % 3] - floor;
  const colored = falling + rising;
  // A ramp tops out one step short of the amplitude
  const amplitude = (colored * SECTION_SIZE) / (SECTION_SIZE - 1);
  const offset = colored === 0 ? 0 : ((SECTION_SIZE - 1) * rising) / colored;
  const total = floor + amplitude;
  return {
    // The firmware scales hue by three quarters, rounding down, so this is
    // the lowest hue that lands on the nearest step
    hue: Math.ceil((Math.round(section * SECTION_SIZE + offset) * 4) / 3),
    saturation: total === 0 ? 0 : Math.round((255 * amplitude) / total),
    // The two colored channels can't sum past the value, so a brighter pick
    // is capped here, which scales all three channels alike
    value: Math.round(Math.min(total, 255)),
  };
}
