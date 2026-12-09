import type { Color } from 'rvl-color';

import type {
  EditablePatternType,
  PatternDraft,
  PatternType,
} from '../../common/patterns.ts';

// A pattern's type and that type's fields, without its name
export type PatternFields = PatternDraft extends infer Draft
  ? Draft extends PatternDraft
    ? Omit<Draft, 'name'>
    : never
  : never;

// In the order the type selector offers them, the current app's
export const PATTERN_TYPES: readonly EditablePatternType[] = [
  'solid',
  'wave',
  'colorCycle',
  'pulse',
  'rainbow',
];

export const PATTERN_TYPE_LABELS: Record<PatternType, string> = {
  solid: 'Solid',
  wave: 'Wave',
  colorCycle: 'Color Cycle',
  pulse: 'Pulse',
  rainbow: 'Rainbow',
  on: 'On',
};

function createHue(hue: number): Color {
  return { type: 'hueSaturation', hue, saturation: 1 };
}

const RED = createHue(0);
const FIRST_RATE = 4;
const FIRST_DISTANCE_PERIOD = 32;

// The current app's defaults, which a type starts from when it is picked
export function createDefaultFields(type: EditablePatternType): PatternFields {
  switch (type) {
    case 'solid':
      return { type, color: RED };
    case 'pulse':
      return { type, rate: FIRST_RATE, color: RED };
    case 'rainbow':
      return {
        type,
        rate: FIRST_RATE,
        distancePeriod: FIRST_DISTANCE_PERIOD,
      };
    case 'colorCycle':
      return { type, rate: FIRST_RATE };
    case 'wave':
      return {
        type,
        rate: FIRST_RATE,
        distancePeriod: FIRST_DISTANCE_PERIOD,
        waveColor: RED,
        foregroundColor: createHue(120),
        backgroundColor: createHue(240),
      };
  }
}
