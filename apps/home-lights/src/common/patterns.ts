// A pattern as the page and the server pass it, with a color's ranges from
// rvl-color and a rate's from rvl-node, where the fields read them too

import { HUE_RANGE, SATURATION_RANGE, TEMPERATURE_RANGE } from 'rvl-color';
import { RATE_RANGE } from 'rvl-node/constants';
import { Type } from 'typebox';

// The page's Spacing: the scene's distance period, in pixels per cycle. The
// app's own range, inside the 1 to 255 a scene takes
export const DISTANCE_PERIOD_RANGE = { min: 8, max: 128 } as const;
export const DISTANCE_PERIOD_STEP = 8;

// A pattern's fields are stored as they arrive, so each object here refuses a
// property it doesn't name. A color has no value of its own, for one
const CLOSED = { additionalProperties: false };

const ColorSchema = Type.Union([
  Type.Object(
    {
      type: Type.Literal('hueSaturation'),
      hue: Type.Integer({ minimum: HUE_RANGE.min, maximum: HUE_RANGE.max }),
      saturation: Type.Number({
        minimum: SATURATION_RANGE.min,
        maximum: SATURATION_RANGE.max,
      }),
    },
    CLOSED
  ),
  Type.Object(
    {
      type: Type.Literal('temperature'),
      temperature: Type.Integer({
        minimum: TEMPERATURE_RANGE.min,
        maximum: TEMPERATURE_RANGE.max,
      }),
    },
    CLOSED
  ),
]);

// Whole numbers, since a scene's bytes take no fraction. Within what every
// builder takes, so no stored pattern can make one throw
const RateSchema = Type.Integer({
  minimum: RATE_RANGE.min,
  maximum: RATE_RANGE.max,
});

const DistancePeriodSchema = Type.Integer({
  minimum: DISTANCE_PERIOD_RANGE.min,
  maximum: DISTANCE_PERIOD_RANGE.max,
});

// A pattern before it has an ID: its name, its type and that type's own
// fields
export const PatternDraftSchema = Type.Union([
  Type.Object(
    { name: Type.String(), type: Type.Literal('solid'), color: ColorSchema },
    CLOSED
  ),
  Type.Object(
    {
      name: Type.String(),
      type: Type.Literal('pulse'),
      rate: RateSchema,
      color: ColorSchema,
    },
    CLOSED
  ),
  Type.Object(
    {
      name: Type.String(),
      type: Type.Literal('rainbow'),
      rate: RateSchema,
      distancePeriod: DistancePeriodSchema,
    },
    CLOSED
  ),
  Type.Object(
    { name: Type.String(), type: Type.Literal('colorCycle'), rate: RateSchema },
    CLOSED
  ),
  Type.Object(
    {
      name: Type.String(),
      type: Type.Literal('wave'),
      rate: RateSchema,
      distancePeriod: DistancePeriodSchema,
      waveColor: ColorSchema,
      foregroundColor: ColorSchema,
      backgroundColor: ColorSchema,
    },
    CLOSED
  ),
]);

export type PatternDraft = Type.Static<typeof PatternDraftSchema>;

// The types a person can make a pattern of
export type EditablePatternType = PatternDraft['type'];

// The built-in pattern an outlet takes to be on, made with the database. It
// is never changed or deleted, so no request can carry it
const OnPatternSchema = Type.Object(
  { name: Type.String(), type: Type.Literal('on') },
  CLOSED
);

export const StoredPatternSchema = Type.Union([
  PatternDraftSchema,
  OnPatternSchema,
]);

export type EditablePattern = PatternDraft & { id: number };

export type Pattern = Type.Static<typeof StoredPatternSchema> & { id: number };

export type PatternType = Pattern['type'];
