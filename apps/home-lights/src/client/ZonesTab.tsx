import {
  Accordion,
  ActionIcon,
  Button,
  Container,
  Group,
  Stack,
  Switch,
  Text,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPencil, IconTrash, IconX } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

import { type Zone } from '../common/messages.ts';
import { askToDelete } from './askToDelete.tsx';
import { deleteZone, setZonePower } from './connection.ts';
import { ZoneDrawer } from './ZoneDrawer.tsx';
import classes from './ZonesTab.module.css';

type ItemProps = {
  zone: Zone;
  editing: boolean;
  onEdit: (zone: Zone) => void;
};

// The switch and the buttons sit beside the control that opens the zone, so
// none of them opens or closes it
function ZoneItem({ zone, editing, onEdit }: ItemProps) {
  return (
    <Accordion.Item value={String(zone.id)}>
      <Group className={classes.header} wrap="nowrap" gap={0} pl="md">
        {editing ? (
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`Delete ${zone.name}`}
            onClick={() => {
              askToDelete('zone', [zone.name], () => {
                void deleteZone(zone.id);
              });
            }}
          >
            <IconTrash size={18} />
          </ActionIcon>
        ) : (
          // Shows what the server has, and moves when the new state arrives
          <Switch
            checked={zone.power}
            aria-label={`${zone.name} power`}
            onChange={(event) => {
              void setZonePower(zone.id, event.currentTarget.checked);
            }}
          />
        )}
        <Accordion.Control className={classes.control} flex={1} miw={0}>
          <Text fw={600} truncate>
            {zone.name}
          </Text>
        </Accordion.Control>
        {editing && (
          <ActionIcon
            variant="subtle"
            color="gray"
            mr="xs"
            aria-label={`Edit ${zone.name}`}
            onClick={() => {
              onEdit(zone);
            }}
          >
            <IconPencil size={18} />
          </ActionIcon>
        )}
      </Group>
      <Accordion.Panel>
        <Text size="sm" c="dimmed">
          No scenes yet.
        </Text>
      </Accordion.Panel>
    </Accordion.Item>
  );
}

// Unmounted when the tab is left, so it comes back in using with every zone
// closed
export function ZonesTab({ zones }: { zones: Zone[] }) {
  const [editing, setEditing] = useState(false);
  const [openZoneIds, setOpenZoneIds] = useState<string[]>([]);
  // The zone outlives the open flag, so the title holds through the
  // slide-out. None is a new zone
  const [edited, setEdited] = useState<Zone>();
  const [drawerOpened, drawer] = useDisclosure();

  useEffect(() => {
    function closeZonesIfHidden(): void {
      if (document.visibilityState === 'hidden') {
        setOpenZoneIds([]);
      }
    }
    document.addEventListener('visibilitychange', closeZonesIfHidden);
    return () => {
      document.removeEventListener('visibilitychange', closeZonesIfHidden);
    };
  }, []);

  function openDrawer(zone: Zone | undefined): void {
    setEdited(zone);
    drawer.open();
  }

  return (
    <Container size="sm">
      <Stack>
        <Group>
          {editing && (
            <Button
              onClick={() => {
                openDrawer(undefined);
              }}
            >
              Create zone
            </Button>
          )}
          <ActionIcon
            variant="default"
            size="lg"
            ml="auto"
            aria-label={editing ? 'Stop editing' : 'Edit zones'}
            onClick={() => {
              setEditing(!editing);
            }}
          >
            {editing ? <IconX size={18} /> : <IconPencil size={18} />}
          </ActionIcon>
        </Group>
        {zones.length === 0 ? (
          <Text c="dimmed">
            {editing
              ? 'No zones yet.'
              : 'No zones yet. Use the pencil to create one.'}
          </Text>
        ) : (
          <Accordion multiple value={openZoneIds} onChange={setOpenZoneIds}>
            {zones.map((zone) => (
              <ZoneItem
                key={zone.id}
                zone={zone}
                editing={editing}
                onEdit={openDrawer}
              />
            ))}
          </Accordion>
        )}
      </Stack>
      <ZoneDrawer
        opened={drawerOpened}
        onClose={drawer.close}
        zone={edited}
        zones={zones}
      />
    </Container>
  );
}
