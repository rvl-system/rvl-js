import {
  convertColorToRgb,
  convertRgbToXy,
  convertTemperatureToMirek,
} from 'rvl-color';

import { type Pattern } from '../../../common/patterns.ts';
import { type BulbState } from './bridge/index.ts';

// By R15.3, a light that is on is at full brightness
const FULL_BRIGHTNESS = 100;

// A color as the swatch shows it, and a white by its temperature, which each
// bulb turns into light by its own conversion. The server refuses a bulb
// any pattern but a solid one, so another is a bug
export function buildBulbState(pattern: Pattern): BulbState {
  if (pattern.type !== 'solid') {
    throw new Error(
      `A Philips Hue light has the pattern "${pattern.name}", which isn't solid`
    );
  }
  const { color } = pattern;
  return {
    on: true,
    brightness: FULL_BRIGHTNESS,
    color:
      color.type === 'temperature'
        ? { mirek: convertTemperatureToMirek(color.temperature) }
        : { xy: convertRgbToXy(convertColorToRgb(color)) },
  };
}
