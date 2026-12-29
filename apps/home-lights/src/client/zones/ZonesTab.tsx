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

import type { Light, Scene, Zone } from '../../common/messages.ts';
import type { Pattern } from '../../common/patterns.ts';
import { deleteZone, selectScene, setZonePower } from '../connection.ts';
import { askToDelete } from '../shared/askToDelete.tsx';
import { SceneDrawer } from './SceneDrawer.tsx';
import { ZoneDrawer } from './ZoneDrawer.tsx';
import { ZoneScenes } from './ZoneScenes.tsx';
import classes from './ZonesTab.module.css';

type ItemProps = {
  zone: Zone;
  // The zone's own
  scenes: Scene[];
  editing: boolean;
  onEdit: (zone: Zone) => void;
  onSelectScene: (scene: Scene) => void;
  // None creates one
  onEditScene: (scene: Scene | undefined) => void;
};

// The switch and the buttons sit beside the control that opens the zone, so
// none of them opens or closes it
function ZoneItem({
  zone,
  scenes,
  editing,
  onEdit,
  onSelectScene,
  onEditScene,
}: ItemProps) {
  const currentScene = scenes.find(({ id }) => id === zone.currentSceneId);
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
          {/* Taller on a phone, inside the control so all of it can be tapped */}
          <Text fw={600} truncate py={{ base: 'sm', sm: 0 }}>
            {zone.name}
            {currentScene !== undefined && (
              <Text span fw={400} fs="italic" c="dimmed">
                {` (${currentScene.name})`}
              </Text>
            )}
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
        <ZoneScenes
          scenes={scenes}
          currentSceneId={zone.currentSceneId}
          editing={editing}
          onSelect={onSelectScene}
          onEdit={onEditScene}
          onCreate={() => {
            onEditScene(undefined);
          }}
        />
      </Accordion.Panel>
    </Accordion.Item>
  );
}

type Props = {
  zones: Zone[];
  scenes: Scene[];
  lights: Light[];
  patterns: Pattern[];
};

// Unmounted when the tab is left, so it comes back in using with every zone
// closed
export function ZonesTab({ zones, scenes, lights, patterns }: Props) {
  const [editing, setEditing] = useState(false);
  const [openZoneIds, setOpenZoneIds] = useState<string[]>([]);
  // The zone outlives the open flag, so the title holds through the
  // slide-out. None is a new zone
  const [edited, setEdited] = useState<Zone>();
  const [drawerOpened, drawer] = useDisclosure();
  // The same for a scene, with the zone it is in. No scene is a new one
  const [editedScene, setEditedScene] = useState<{
    zoneId: number;
    scene: Scene | undefined;
  }>();
  const [sceneDrawerOpened, sceneDrawer] = useDisclosure();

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

  function openSceneDrawer(zoneId: number, scene: Scene | undefined): void {
    setEditedScene({ zoneId, scene });
    sceneDrawer.open();
  }

  // Closes the zone, also when the scene was already its current one
  function selectAndClose(scene: Scene): void {
    void selectScene(scene.id);
    setOpenZoneIds((ids) => ids.filter((id) => id !== String(scene.zoneId)));
  }

  // On a phone the rows have an inset of their own, so the tab drops its padding
  // and takes back part of the shell's, which leaves xs on each side
  return (
    <Container
      size="sm"
      px={{ base: 0, sm: 'md' }}
      mx={{
        base: 'calc(var(--mantine-spacing-xs) - var(--mantine-spacing-md))',
        sm: 'auto',
      }}
    >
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
                scenes={scenes.filter(({ zoneId }) => zoneId === zone.id)}
                editing={editing}
                onEdit={openDrawer}
                onSelectScene={selectAndClose}
                onEditScene={(scene) => {
                  openSceneDrawer(zone.id, scene);
                }}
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
      <SceneDrawer
        opened={sceneDrawerOpened}
        onClose={sceneDrawer.close}
        zoneId={editedScene?.zoneId}
        scene={editedScene?.scene}
        scenes={scenes}
        lights={lights}
        patterns={patterns}
      />
    </Container>
  );
}
