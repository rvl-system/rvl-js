import { ActionIcon, Button, Group, NavLink, Stack, Text } from '@mantine/core';
import { IconPencil, IconTrash } from '@tabler/icons-react';

import type { Scene } from '../../common/messages.ts';
import { deleteScene } from '../connection.ts';
import { askToDelete } from '../shared/askToDelete.tsx';

type RowProps = { scene: Scene; onEdit: (scene: Scene) => void };

function EditingSceneRow({ scene, onEdit }: RowProps) {
  return (
    <Group wrap="nowrap" gap="xs" py={4}>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`Delete ${scene.name}`}
        onClick={() => {
          askToDelete('scene', [scene.name], () => {
            void deleteScene(scene.id);
          });
        }}
      >
        <IconTrash size={18} />
      </ActionIcon>
      <Text flex={1} miw={0} truncate>
        {scene.name}
      </Text>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`Edit ${scene.name}`}
        onClick={() => {
          onEdit(scene);
        }}
      >
        <IconPencil size={18} />
      </ActionIcon>
    </Group>
  );
}

type Props = {
  // The zone's own, in the order they were added
  scenes: Scene[];
  currentSceneId: number | null;
  editing: boolean;
  onSelect: (scene: Scene) => void;
  onEdit: (scene: Scene) => void;
  onCreate: () => void;
};

// While using, a tap selects a scene and the current one is marked. While
// editing, none can be selected or is marked
export function ZoneScenes({
  scenes,
  currentSceneId,
  editing,
  onSelect,
  onEdit,
  onCreate,
}: Props) {
  return (
    <Stack gap={0}>
      {scenes.length === 0 && (
        <Text size="sm" c="dimmed">
          No scenes yet.
        </Text>
      )}
      {scenes.map((scene) =>
        editing ? (
          <EditingSceneRow key={scene.id} scene={scene} onEdit={onEdit} />
        ) : (
          <NavLink
            key={scene.id}
            // A button, so Tab reaches it. The anchor it renders by default
            // has no address, which leaves it out
            component="button"
            label={scene.name}
            active={scene.id === currentSceneId}
            // Larger on a phone, where it is tapped. The sm values are Mantine's
            // own
            py={{ base: 'md', sm: 8 }}
            px={{ base: 24, sm: 'sm' }}
            bdrs="sm"
            onClick={() => {
              onSelect(scene);
            }}
          />
        )
      )}
      {editing && (
        <Button variant="default" fullWidth mt="xs" onClick={onCreate}>
          Create scene
        </Button>
      )}
    </Stack>
  );
}
