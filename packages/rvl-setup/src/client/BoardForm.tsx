import { Badge, Stack, TextInput } from '@mantine/core';
import { useAtomValue } from 'jotai';
import {
  NumberField,
  SelectField,
  SliderField,
  TextField,
} from 'rvl-components';
import {
  COLOR_ORDERS,
  DIRECTIONS,
  NICKNAME_LENGTH,
  PROPERTY_RANGES,
} from 'rvl-node/constants';

import type { Board, ConfigureFields, Property } from '../common/messages.ts';
import { configureBoard } from './connection.ts';
import { IdentifyButton } from './IdentifyButton.tsx';
import { onlineAtom } from './state.ts';

const CHANNELS = Array.from(
  { length: PROPERTY_RANGES.channel.max - PROPERTY_RANGES.channel.min + 1 },
  (_, index) => PROPERTY_RANGES.channel.min + index
);

const DIRECTION_LABELS: Record<Board['direction'], string> = {
  forward: 'Forward',
  reverse: 'Reverse',
};

// What a row says while the board honors its property
function describeHonored(property: Property): string | undefined {
  switch (property) {
    case 'currentLimit':
      return "The continuous rating of what feeds the strip, in mA: the USB connector or cable, or the strip's own supply. Brightness is scaled down on any frame that would draw more.";
    case 'pixelOffset':
      return 'How many pixels into the pattern this strip starts. A reversed strip starts at the end away from the board.';
    case 'direction':
      return 'Reverse when the pattern should start at the end away from the board. The pixel count must then be exact.';
    default:
      return undefined;
  }
}

// Why a board doesn't honor a property
function describeMissing(property: Property): string {
  switch (property) {
    case 'statusLedBrightness':
      return 'No status LED';
    default:
      return 'Not supported';
  }
}

export function BoardForm({ board }: { board: Board }) {
  const online = useAtomValue(onlineAtom);
  const { deviceId, hardwareId, capabilities } = board;
  const makeRowProps = (property: Property) => ({
    disabled: !online || !capabilities[property],
    description: capabilities[property]
      ? describeHonored(property)
      : describeMissing(property),
  });
  const configure = (fields: ConfigureFields) =>
    configureBoard(hardwareId, fields);
  return (
    <Stack>
      {!board.answering && (
        <Badge color="gray" w="fit-content">
          Not answering
        </Badge>
      )}
      <TextInput label="Current ID" value={String(deviceId)} disabled />
      <TextInput label="Hardware ID" value={hardwareId} disabled />
      <SelectField
        label="Channel"
        options={CHANNELS}
        value={board.channel}
        save={(value) => configure({ property: 'channel', value })}
        {...makeRowProps('channel')}
      />
      <SliderField
        label="Brightness"
        range={PROPERTY_RANGES.brightness}
        value={board.brightness}
        save={(value) => configure({ property: 'brightness', value })}
        {...makeRowProps('brightness')}
      />
      <NumberField
        label="Pixel count"
        range={PROPERTY_RANGES.pixelCount}
        value={board.pixelCount}
        save={(value) => configure({ property: 'pixelCount', value })}
        {...makeRowProps('pixelCount')}
      />
      <NumberField
        label="Pixel offset"
        range={PROPERTY_RANGES.pixelOffset}
        value={board.pixelOffset}
        save={(value) => configure({ property: 'pixelOffset', value })}
        {...makeRowProps('pixelOffset')}
      />
      <SelectField
        label="Direction"
        options={DIRECTIONS}
        value={board.direction}
        formatOption={(direction) => DIRECTION_LABELS[direction]}
        save={(value) => configure({ property: 'direction', value })}
        {...makeRowProps('direction')}
      />
      <NumberField
        label="Current limit"
        range={PROPERTY_RANGES.currentLimit}
        unit="mA"
        value={board.currentLimit}
        save={(value) => configure({ property: 'currentLimit', value })}
        {...makeRowProps('currentLimit')}
      />
      <SelectField
        label="Color order"
        options={COLOR_ORDERS}
        value={board.colorOrder}
        save={(value) => configure({ property: 'colorOrder', value })}
        {...makeRowProps('colorOrder')}
      />
      <SliderField
        label="Status LED brightness"
        range={PROPERTY_RANGES.statusLedBrightness}
        value={board.statusLedBrightness}
        save={(value) => configure({ property: 'statusLedBrightness', value })}
        {...makeRowProps('statusLedBrightness')}
      />
      <TextField
        label="Nickname"
        placeholder="unnamed"
        maxLength={NICKNAME_LENGTH}
        value={board.nickname}
        save={(value) => configure({ property: 'nickname', value })}
        {...makeRowProps('nickname')}
      />
      <IdentifyButton hardwareId={hardwareId} />
    </Stack>
  );
}
