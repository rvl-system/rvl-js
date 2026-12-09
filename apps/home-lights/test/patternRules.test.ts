import { RATE_RANGE } from 'rvl-node/constants';
import { Compile } from 'typebox/compile';
import { expect, test } from 'vitest';

import { canKindUsePatternType } from '../src/common/lightKinds.ts';
import type { Light } from '../src/common/messages.ts';
import {
  DISTANCE_PERIOD_RANGE,
  type PatternDraft,
  PatternDraftSchema,
  type PatternType,
} from '../src/common/patterns.ts';

const draftValidator = Compile(PatternDraftSchema);

const RED = { type: 'hueSaturation', hue: 0, saturation: 1 } as const;

const DRAFTS: PatternDraft[] = [
  { name: 'Red', type: 'solid', color: RED },
  { name: 'Pulse', type: 'pulse', rate: 4, color: RED },
  { name: 'Rainbow', type: 'rainbow', rate: 4, distancePeriod: 32 },
  { name: 'Cycle', type: 'colorCycle', rate: 4 },
  {
    name: 'Wave',
    type: 'wave',
    rate: 4,
    distancePeriod: 32,
    waveColor: RED,
    foregroundColor: RED,
    backgroundColor: RED,
  },
];

test.each(DRAFTS)(
  'a $type pattern as the drawer makes it is taken',
  (draft) => {
    expect(draftValidator.Check(draft)).toBe(true);
  }
);

// Each value a type has, below its range, above it and as a fraction
const OUT_OF_RANGE: [string, object][] = DRAFTS.flatMap((draft) => [
  ...('rate' in draft
    ? ([
        [
          `${draft.type}'s rate below its range`,
          { ...draft, rate: RATE_RANGE.min - 1 },
        ],
        [
          `${draft.type}'s rate above its range`,
          { ...draft, rate: RATE_RANGE.max + 1 },
        ],
        [`${draft.type}'s rate as a fraction`, { ...draft, rate: 4.5 }],
      ] satisfies [string, object][])
    : []),
  ...('distancePeriod' in draft
    ? ([
        [
          `${draft.type}'s spacing below its range`,
          { ...draft, distancePeriod: DISTANCE_PERIOD_RANGE.min - 1 },
        ],
        [
          `${draft.type}'s spacing above its range`,
          { ...draft, distancePeriod: DISTANCE_PERIOD_RANGE.max + 1 },
        ],
        [
          `${draft.type}'s spacing as a fraction`,
          { ...draft, distancePeriod: 32.5 },
        ],
      ] satisfies [string, object][])
    : []),
]);

test.each(OUT_OF_RANGE)('%s is refused', (_, draft) => {
  expect(draftValidator.Check(draft)).toBe(false);
});

test.each([
  [
    'a solid pattern with a rate',
    { name: 'Red', type: 'solid', color: RED, rate: 4 },
  ],
  [
    'a color cycle with a color',
    { name: 'Cycle', type: 'colorCycle', rate: 4, color: RED },
  ],
  [
    'a rainbow with a wave color',
    {
      name: 'Rainbow',
      type: 'rainbow',
      rate: 4,
      distancePeriod: 32,
      waveColor: RED,
    },
  ],
  [
    'a color with a value',
    { name: 'Red', type: 'solid', color: { ...RED, value: 1 } },
  ],
])('%s is refused', (_, draft) => {
  expect(draftValidator.Check(draft)).toBe(false);
});

const TYPES: PatternType[] = [
  'solid',
  'pulse',
  'rainbow',
  'colorCycle',
  'wave',
  'on',
];

const TAKES: Record<Light['kind'], PatternType[]> = {
  strip: ['solid', 'pulse', 'rainbow', 'colorCycle', 'wave'],
  bulb: ['solid'],
  outlet: ['on'],
};

test.each(Object.entries(TAKES))('a %s takes only %j', (kind, takes) => {
  for (const type of TYPES) {
    expect(canKindUsePatternType(kind as Light['kind'], type)).toBe(
      takes.includes(type)
    );
  }
});
