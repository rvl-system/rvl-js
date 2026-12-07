import { ActionIcon, Box, Container, Group, Stack, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';

import { type Light } from '../common/messages.ts';
import { formatLightName } from '../common/rvlLights.ts';
import { askToDelete } from './askToDelete.tsx';
import { deleteLight } from './connection.ts';
import { LightName } from './LightName.tsx';

function LightItem({ light }: { light: Light }) {
  return (
    <Group justify="space-between" wrap="nowrap">
      <Box miw={0}>
        <LightName name={light.name} />
        <Text size="sm" c="dimmed">
          Unassigned
        </Text>
      </Box>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`Delete ${formatLightName(light.name)}`}
        onClick={() => {
          askToDelete('light', [formatLightName(light.name)], () => {
            void deleteLight(light.id);
          });
        }}
      >
        <IconTrash size={18} />
      </ActionIcon>
    </Group>
  );
}

export function LightsTab({ lights }: { lights: Light[] }) {
  return (
    <Container size="sm">
      {lights.length === 0 ? (
        <Text c="dimmed">
          No lights yet. Add RVL lights with Update Lights, under Settings.
        </Text>
      ) : (
        <Stack>
          {lights.map((light) => (
            <LightItem key={light.id} light={light} />
          ))}
        </Stack>
      )}
    </Container>
  );
}
