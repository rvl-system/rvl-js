import { Text } from '@mantine/core';

import { formatLightName } from '../../common/stagedLights.ts';

export function LightName({ name }: { name: string }) {
  const unnamed = name === '';
  return (
    <Text
      fw={600}
      truncate
      fs={unnamed ? 'italic' : undefined}
      c={unnamed ? 'dimmed' : undefined}
    >
      {formatLightName(name)}
    </Text>
  );
}
