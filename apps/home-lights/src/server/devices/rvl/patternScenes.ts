import {
  type Color,
  convertColorToRgb,
  convertRgbToFirmwareColor,
} from 'rvl-color';
import {
  type AnimationParameters,
  createColorCycleAnimation,
  createMovingAnimation,
  createPulsingAnimation,
  createRainbowAnimation,
  createSolidColorAnimation,
} from 'rvl-node';

import type { Pattern } from '../../../common/patterns.ts';

// A light that is on is at full brightness
const FULL_ALPHA = 255;

// The moving builder's own spacing, the waves in a distance period. Wave has
// no control for it, and the current app fixes it at 2
const WAVE_SPACING = 2;

// The color the swatch shows, as near as a strip can show it
function convertColorForStrip(color: Color): {
  hue: number;
  saturation: number;
} {
  const { hue, saturation } = convertRgbToFirmwareColor(
    convertColorToRgb(color)
  );
  return { hue, saturation };
}

// What a strip is sent for a pattern: the layers of its type, and for a
// pattern with Spacing, that as the scene's distance period. The server
// refuses a strip the On pattern, so it is a bug
export function buildPatternScene(pattern: Pattern): AnimationParameters {
  switch (pattern.type) {
    case 'on':
      throw new Error(`A strip has the On pattern, "${pattern.name}"`);
    case 'solid': {
      const { hue, saturation } = convertColorForStrip(pattern.color);
      return {
        animations: [createSolidColorAnimation(hue, saturation, FULL_ALPHA)],
      };
    }
    case 'pulse': {
      const { hue, saturation } = convertColorForStrip(pattern.color);
      return {
        animations: [createPulsingAnimation(hue, saturation, pattern.rate)],
      };
    }
    case 'rainbow':
      return {
        distancePeriod: pattern.distancePeriod,
        animations: [createRainbowAnimation(FULL_ALPHA, pattern.rate)],
      };
    case 'colorCycle':
      return {
        animations: [createColorCycleAnimation(pattern.rate, FULL_ALPHA)],
      };
    case 'wave': {
      const wave = convertColorForStrip(pattern.waveColor);
      const foreground = convertColorForStrip(pattern.foregroundColor);
      const background = convertColorForStrip(pattern.backgroundColor);
      return {
        distancePeriod: pattern.distancePeriod,
        animations: [
          createMovingAnimation(
            wave.hue,
            wave.saturation,
            pattern.rate,
            WAVE_SPACING
          ),
          createPulsingAnimation(
            foreground.hue,
            foreground.saturation,
            pattern.rate
          ),
          createSolidColorAnimation(
            background.hue,
            background.saturation,
            FULL_ALPHA
          ),
        ],
      };
    }
  }
}
