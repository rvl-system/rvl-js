// A pattern as the page and the server pass it, with a color's ranges from
// rvl-color, where the color field reads them too

import { HUE_RANGE, SATURATION_RANGE, TEMPERATURE_RANGE } from 'rvl-color';
import { Type } from 'typebox';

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

// A pattern before it has an ID: its name, its type and that type's own
// fields. One member for now, and one more for each type that joins
export const PatternDraftSchema = Type.Union([
  Type.Object(
    {
      name: Type.String(),
      type: Type.Literal('solid'),
      color: ColorSchema,
    },
    CLOSED
  ),
]);

export type PatternDraft = Type.Static<typeof PatternDraftSchema>;

export type Pattern = PatternDraft & { id: number };
