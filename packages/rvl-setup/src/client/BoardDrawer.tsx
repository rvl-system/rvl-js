import { Drawer, Text } from '@mantine/core';
import { useAtomValue } from 'jotai';

import { BoardForm } from './BoardForm.tsx';
import { BoardName } from './BoardName.tsx';
import { boardFamily } from './state.ts';

type Props = {
  hardwareId: string;
  opened: boolean;
  onClose: () => void;
};

export function BoardDrawer({ hardwareId, opened, onClose }: Props) {
  const board = useAtomValue(boardFamily(hardwareId));
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="right"
      size="md"
      title={board ? <BoardName board={board} /> : 'Board'}
    >
      {board ? (
        <BoardForm board={board} />
      ) : (
        <Text c="dimmed">This board has stopped answering.</Text>
      )}
    </Drawer>
  );
}
