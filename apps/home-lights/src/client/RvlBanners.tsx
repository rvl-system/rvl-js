import { Alert, Stack } from '@mantine/core';
import { IconAlertTriangle, IconPlugConnectedX } from '@tabler/icons-react';
import { useFleetBoards } from 'rvl-setup/client';

import { type Light } from '../common/messages.ts';
import {
  formatLightName,
  hasProblem,
  listMissingLights,
} from '../common/rvlLights.ts';

// Neither shows while the fleet can't be seen, when every light would count
// as missing
export function RvlBanners({ lights }: { lights: Light[] }) {
  const boards = useFleetBoards();
  if (boards === undefined) {
    return null;
  }
  const missing = listMissingLights(lights, boards);
  const problem = hasProblem(lights, boards);
  if (!problem && missing.length === 0) {
    return null;
  }
  return (
    <Stack gap="xs" mb="md">
      {problem && (
        <Alert
          color="red"
          title="RVL Configuration Error"
          icon={<IconAlertTriangle />}
        />
      )}
      {missing.length > 0 && (
        <Alert
          color="yellow"
          title="RVL lights missing"
          icon={<IconPlugConnectedX />}
        >
          {missing.map((light) => formatLightName(light.name)).join(', ')}
        </Alert>
      )}
    </Stack>
  );
}
