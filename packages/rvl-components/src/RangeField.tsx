import { Input, Slider } from '@mantine/core';

type Props = {
  label: string;
  range: { min: number; max: number };
  step?: number;
  defaultValue: number;
  onChange: (value: number) => void;
};

// A slider for a form that confirms once: a value in, and each new value out.
// SliderField is for a value saved as it is dragged
export function RangeField({
  label,
  range: { min, max },
  step = 1,
  defaultValue,
  onChange,
}: Props) {
  return (
    <Input.Wrapper label={label}>
      <Slider
        min={min}
        max={max}
        step={step}
        defaultValue={defaultValue}
        onChange={onChange}
      />
    </Input.Wrapper>
  );
}
