import { ActionIcon, Box, Container, Group, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPencil, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';

import { type Light, type Zone } from '../../common/messages.ts';
import { formatLightName } from '../../common/stagedLights.ts';
import { deleteLight } from '../connection.ts';
import { askToDelete } from '../shared/askToDelete.tsx';
import { LightName } from '../shared/LightName.tsx';
import { LightDrawer } from './LightDrawer.tsx';

type ItemProps = {
  light: Light;
  zones: Zone[];
  onEdit: (light: Light) => void;
};

function LightItem({ light, zones, onEdit }: ItemProps) {
  const zone = zones.find((candidate) => candidate.id === light.zoneId);
  const name = formatLightName(light.name);
  return (
    <Group justify="space-between" wrap="nowrap">
      <Box miw={0}>
        <LightName name={light.name} />
        <Text
          size="sm"
          c="dimmed"
          truncate
          fs={zone === undefined ? 'italic' : undefined}
        >
          {zone === undefined ? 'Unassigned' : zone.name}
        </Text>
      </Box>
      <Group gap="xs" wrap="nowrap">
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={`Edit ${name}`}
          onClick={() => {
            onEdit(light);
          }}
        >
          <IconPencil size={18} />
        </ActionIcon>
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={`Delete ${name}`}
          onClick={() => {
            askToDelete('light', [name], () => {
              void deleteLight(light.id);
            });
          }}
        >
          <IconTrash size={18} />
        </ActionIcon>
      </Group>
    </Group>
  );
}

type Props = { lights: Light[]; zones: Zone[] };

export function LightsTab({ lights, zones }: Props) {
  // The light outlives the open flag, so the title holds through the
  // slide-out
  const [edited, setEdited] = useState<Light>();
  const [opened, { open, close }] = useDisclosure();

  function openDrawer(light: Light): void {
    setEdited(light);
    open();
  }

  return (
    <Container size="sm">
      {lights.length === 0 ? (
        <Text c="dimmed">
          No lights yet. Add them with Update Lights, under RVL or Philips Hue
          in Settings.
        </Text>
      ) : (
        <Stack>
          {lights.map((light) => (
            <LightItem
              key={light.id}
              light={light}
              zones={zones}
              onEdit={openDrawer}
            />
          ))}
        </Stack>
      )}
      <LightDrawer
        opened={opened}
        onClose={close}
        light={edited}
        zones={zones}
      />
    </Container>
  );
}
