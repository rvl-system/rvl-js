import { ColorField, RangeField } from 'rvl-components';
import { RATE_RANGE } from 'rvl-node/constants';

import {
  DISTANCE_PERIOD_RANGE,
  DISTANCE_PERIOD_STEP,
} from '../../common/patterns.ts';
import { type PatternFields as Fields } from './patternTypes.ts';

type Props = {
  // As the form holds them now. Each field reads its own value once, as it
  // starts, and hands back each new one, which joins the rest here. The form
  // keys this by the type, so a new type's fields start over
  fields: Fields;
  onChange: (fields: Fields) => void;
};

// A type's own fields, in the current app's order
export function PatternFields({ fields, onChange }: Props) {
  switch (fields.type) {
    case 'solid':
      return (
        <ColorField
          label="Color"
          defaultValue={fields.color}
          onChange={(color) => {
            onChange({ ...fields, color });
          }}
        />
      );
    case 'pulse':
      return (
        <>
          <RangeField
            label="Rate"
            range={RATE_RANGE}
            defaultValue={fields.rate}
            onChange={(rate) => {
              onChange({ ...fields, rate });
            }}
          />
          <ColorField
            label="Color"
            defaultValue={fields.color}
            onChange={(color) => {
              onChange({ ...fields, color });
            }}
          />
        </>
      );
    case 'rainbow':
      return (
        <>
          <RangeField
            label="Rate"
            range={RATE_RANGE}
            defaultValue={fields.rate}
            onChange={(rate) => {
              onChange({ ...fields, rate });
            }}
          />
          <RangeField
            label="Spacing"
            range={DISTANCE_PERIOD_RANGE}
            step={DISTANCE_PERIOD_STEP}
            defaultValue={fields.distancePeriod}
            onChange={(distancePeriod) => {
              onChange({ ...fields, distancePeriod });
            }}
          />
        </>
      );
    case 'colorCycle':
      return (
        <RangeField
          label="Rate"
          range={RATE_RANGE}
          defaultValue={fields.rate}
          onChange={(rate) => {
            onChange({ ...fields, rate });
          }}
        />
      );
    case 'wave':
      return (
        <>
          <RangeField
            label="Rate"
            range={RATE_RANGE}
            defaultValue={fields.rate}
            onChange={(rate) => {
              onChange({ ...fields, rate });
            }}
          />
          <RangeField
            label="Spacing"
            range={DISTANCE_PERIOD_RANGE}
            step={DISTANCE_PERIOD_STEP}
            defaultValue={fields.distancePeriod}
            onChange={(distancePeriod) => {
              onChange({ ...fields, distancePeriod });
            }}
          />
          <ColorField
            label="Wave Color"
            defaultValue={fields.waveColor}
            onChange={(waveColor) => {
              onChange({ ...fields, waveColor });
            }}
          />
          <ColorField
            label="Foreground Color"
            defaultValue={fields.foregroundColor}
            onChange={(foregroundColor) => {
              onChange({ ...fields, foregroundColor });
            }}
          />
          <ColorField
            label="Background Color"
            defaultValue={fields.backgroundColor}
            onChange={(backgroundColor) => {
              onChange({ ...fields, backgroundColor });
            }}
          />
        </>
      );
  }
}
