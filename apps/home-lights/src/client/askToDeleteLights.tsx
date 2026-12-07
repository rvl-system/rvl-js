import { Stack, Text } from '@mantine/core';
import { openConfirmModal } from '@mantine/modals';

import { type Light } from '../common/messages.ts';
import { formatLightName } from '../common/rvlLights.ts';

// The question before any delete of lights, one or several
export function askToDeleteLights(
  lights: Light[],
  onConfirm: () => void
): void {
  const names = lights.map((light) => formatLightName(light.name));
  const several = lights.length > 1;
  openConfirmModal({
    title: several
      ? `Delete ${lights.length} lights?`
      : `Delete "${names[0]}"?`,
    children: (
      <Stack gap="xs">
        {several && <Text size="sm">{names.join(', ')}</Text>}
        <Text size="sm">This operation cannot be undone</Text>
      </Stack>
    ),
    labels: {
      confirm: several ? `Delete ${lights.length} lights` : 'Delete light',
      cancel: 'Cancel',
    },
    confirmProps: { color: 'red' },
    onConfirm,
  });
}
