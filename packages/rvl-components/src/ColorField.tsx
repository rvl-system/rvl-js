import {
  Button,
  Collapse,
  ColorSwatch,
  HueSlider,
  Input,
  SegmentedControl,
  Slider,
  Stack,
} from '@mantine/core';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import { useRef, useState } from 'react';
import {
  type Color,
  convertColorToRgb,
  SATURATION_RANGE,
  TEMPERATURE_RANGE,
} from 'rvl-color';

type Mode = Color['type'];
type HueSaturation = Extract<Color, { type: 'hueSaturation' }>;
type Temperature = Extract<Color, { type: 'temperature' }>;

const MODES: { value: Mode; label: string }[] = [
  { value: 'hueSaturation', label: 'Color' },
  { value: 'temperature', label: 'White' },
];

const SATURATION_STEP = 0.01;
const TEMPERATURE_STEP = 100;
const TEMPERATURE_MARKS = [
  { value: 3000, label: 'Warm' },
  { value: 4000, label: 'Neutral' },
  { value: 5000, label: 'Cool' },
];

// Where a mode starts when the color handed in is of the other one
const FIRST_HUE_SATURATION: HueSaturation = {
  type: 'hueSaturation',
  hue: 0,
  saturation: 1,
};
const FIRST_TEMPERATURE: Temperature = {
  type: 'temperature',
  temperature: 3000,
};

function formatCssColor(color: Color): string {
  const { red, green, blue } = convertColorToRgb(color);
  return `rgb(${red} ${green} ${blue})`;
}

type Props = {
  label: string;
  defaultValue: Color;
  onChange: (color: Color) => void;
};

// A color as a hue and a saturation with no value of its own, or a white by
// its temperature. The swatch that opens it is its preview
export function ColorField({ label, defaultValue, onChange }: Props) {
  const [opened, setOpened] = useState(false);
  const [mode, setMode] = useState<Mode>(defaultValue.type);
  // Each mode keeps its own color while the field is mounted
  const [hueSaturation, setHueSaturation] = useState(
    defaultValue.type === 'hueSaturation' ? defaultValue : FIRST_HUE_SATURATION
  );
  const [temperature, setTemperature] = useState(
    defaultValue.type === 'temperature' ? defaultValue : FIRST_TEMPERATURE
  );
  const color = mode === 'hueSaturation' ? hueSaturation : temperature;
  const wrapper = useRef<HTMLDivElement>(null);

  // To the top of whatever scrolls around it, with its controls below, as
  // far as that can scroll. Only once the controls are there, since until
  // then there may be nothing to scroll
  function scrollToTop(): void {
    wrapper.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function changeHueSaturation(changed: HueSaturation): void {
    setHueSaturation(changed);
    onChange(changed);
  }

  function changeTemperature(changed: Temperature): void {
    setTemperature(changed);
    onChange(changed);
  }

  return (
    <Input.Wrapper ref={wrapper} label={label}>
      <Stack gap="sm" align="flex-start">
        <Button
          variant="default"
          aria-expanded={opened}
          aria-label={opened ? `Close ${label}` : `Open ${label}`}
          rightSection={
            opened ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />
          }
          onClick={() => {
            setOpened(!opened);
          }}
        >
          <ColorSwatch color={formatCssColor(color)} size={22} w={96} />
        </Button>
        <Collapse
          expanded={opened}
          w="100%"
          onTransitionEnd={() => {
            if (opened) {
              scrollToTop();
            }
          }}
        >
          <Stack gap="sm">
            <SegmentedControl
              fullWidth
              data={MODES}
              value={mode}
              onChange={(picked) => {
                const next = MODES.find((one) => one.value === picked)?.value;
                if (next === undefined) {
                  return;
                }
                setMode(next);
                onChange(
                  next === 'hueSaturation' ? hueSaturation : temperature
                );
                // After the other mode's controls are drawn
                requestAnimationFrame(scrollToTop);
              }}
            />
            {mode === 'hueSaturation' ? (
              <>
                <Input.Wrapper label="Hue">
                  <HueSlider
                    value={hueSaturation.hue}
                    onChange={(hue) => {
                      changeHueSaturation({ ...hueSaturation, hue });
                    }}
                  />
                </Input.Wrapper>
                <Input.Wrapper label="Saturation">
                  <Slider
                    min={SATURATION_RANGE.min}
                    max={SATURATION_RANGE.max}
                    step={SATURATION_STEP}
                    label={(saturation) => `${Math.round(saturation * 100)}%`}
                    value={hueSaturation.saturation}
                    onChange={(saturation) => {
                      changeHueSaturation({ ...hueSaturation, saturation });
                    }}
                  />
                </Input.Wrapper>
              </>
            ) : (
              // The margin leaves room for the marks' words under the track
              <Input.Wrapper label="Temperature" mb="lg">
                <Slider
                  min={TEMPERATURE_RANGE.min}
                  max={TEMPERATURE_RANGE.max}
                  step={TEMPERATURE_STEP}
                  marks={TEMPERATURE_MARKS}
                  value={temperature.temperature}
                  onChange={(kelvin) => {
                    changeTemperature({ ...temperature, temperature: kelvin });
                  }}
                />
              </Input.Wrapper>
            )}
          </Stack>
        </Collapse>
      </Stack>
    </Input.Wrapper>
  );
}
