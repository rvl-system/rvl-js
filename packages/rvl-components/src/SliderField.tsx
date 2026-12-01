import { Group, Input, Loader, Slider } from '@mantine/core';
import { useThrottledCallback } from '@mantine/hooks';
import { useRef, useState } from 'react';

import { useAction } from './useAction.ts';

const SEND_INTERVAL = 1000;

type Props = {
  label: string;
  range: { min: number; max: number };
  value: number;
  save: (value: number) => Promise<unknown>;
  disabled?: boolean;
  description?: string;
};

export function SliderField({
  label,
  range: { min, max },
  value,
  save,
  disabled,
  description,
}: Props) {
  const { pending, error, run } = useAction(save);
  const [draft, setDraft] = useState<number>();
  const [dragging, setDragging] = useState(false);
  const lastSent = useRef<number>(undefined);
  const send = (position: number) => {
    if (position === lastSent.current) {
      return;
    }
    lastSent.current = position;
    void run(position);
  };
  const sendThrottled = useThrottledCallback(send, SEND_INTERVAL);
  const shown = (dragging || pending) && draft !== undefined ? draft : value;
  return (
    <Input.Wrapper
      label={
        <Group gap="xs" component="span">
          {label}
          {pending && <Loader size={12} />}
        </Group>
      }
      description={description}
      error={error}
    >
      <Slider
        min={min}
        max={max}
        value={shown}
        disabled={disabled}
        onChange={(position) => {
          if (!dragging) {
            // A new drag sends its first value even if it was the last sent
            lastSent.current = undefined;
          }
          setDraft(position);
          setDragging(true);
          sendThrottled(position);
        }}
        onChangeEnd={(position) => {
          setDragging(false);
          send(position);
        }}
      />
    </Input.Wrapper>
  );
}
