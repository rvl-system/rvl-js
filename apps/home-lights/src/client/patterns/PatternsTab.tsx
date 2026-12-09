import {
  ActionIcon,
  Box,
  Button,
  Container,
  Group,
  Stack,
  Text,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPencil, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';

import type { Light, Scene } from '../../common/messages.ts';
import type { EditablePattern, Pattern } from '../../common/patterns.ts';
import { deletePattern } from '../connection.ts';
import { askToDelete } from '../shared/askToDelete.tsx';
import { PatternDrawer } from './PatternDrawer.tsx';
import { PATTERN_TYPE_LABELS } from './patternTypes.ts';

type ItemProps = {
  pattern: Pattern;
  onEdit: (pattern: EditablePattern) => void;
};

// The On pattern is built in, so it has no buttons
function PatternItem({ pattern, onEdit }: ItemProps) {
  return (
    <Group justify="space-between" wrap="nowrap">
      <Box miw={0}>
        <Text fw={600} truncate>
          {pattern.name}
        </Text>
        <Text size="sm" c="dimmed">
          {PATTERN_TYPE_LABELS[pattern.type]}
        </Text>
      </Box>
      {pattern.type !== 'on' && (
        <Group gap="xs" wrap="nowrap">
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`Edit ${pattern.name}`}
            onClick={() => {
              onEdit(pattern);
            }}
          >
            <IconPencil size={18} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`Delete ${pattern.name}`}
            onClick={() => {
              askToDelete('pattern', [pattern.name], () => {
                void deletePattern(pattern.id);
              });
            }}
          >
            <IconTrash size={18} />
          </ActionIcon>
        </Group>
      )}
    </Group>
  );
}

type Props = { patterns: Pattern[]; scenes: Scene[]; lights: Light[] };

export function PatternsTab({ patterns, scenes, lights }: Props) {
  // The pattern outlives the open flag, so the title holds through the
  // slide-out. None is a new pattern
  const [edited, setEdited] = useState<EditablePattern>();
  const [opened, { open, close }] = useDisclosure();

  function openDrawer(pattern: EditablePattern | undefined): void {
    setEdited(pattern);
    open();
  }

  return (
    <Container size="sm">
      <Stack>
        <Group>
          <Button
            onClick={() => {
              openDrawer(undefined);
            }}
          >
            Create Pattern
          </Button>
        </Group>
        {patterns.map((pattern) => (
          <PatternItem key={pattern.id} pattern={pattern} onEdit={openDrawer} />
        ))}
      </Stack>
      <PatternDrawer
        opened={opened}
        onClose={close}
        pattern={edited}
        patterns={patterns}
        scenes={scenes}
        lights={lights}
      />
    </Container>
  );
}
