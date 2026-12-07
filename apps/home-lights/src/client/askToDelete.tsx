import { Stack, Text } from '@mantine/core';
import { openConfirmModal } from '@mantine/modals';

// The question before any delete, of one thing or of several of one kind,
// such as "light" or "pattern"
export function askToDelete(
  kind: string,
  names: string[],
  onConfirm: () => void
): void {
  const several = names.length > 1;
  openConfirmModal({
    title: several
      ? `Delete ${names.length} ${kind}s?`
      : `Delete "${names[0]}"?`,
    children: (
      <Stack gap="xs">
        {several && <Text size="sm">{names.join(', ')}</Text>}
        <Text size="sm">This operation cannot be undone</Text>
      </Stack>
    ),
    labels: {
      confirm: several ? `Delete ${names.length} ${kind}s` : `Delete ${kind}`,
      cancel: 'Cancel',
    },
    confirmProps: { color: 'red' },
    onConfirm,
  });
}
