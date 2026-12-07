import { SimpleGrid } from '@mantine/core';
import { useAtomValue } from 'jotai';

import { BoardTile } from './BoardTile.tsx';
import { boardIdsAtom } from './state.ts';

export function BoardGrid({
  onOpen,
}: {
  onOpen: (hardwareId: string) => void;
}) {
  const boardIds = useAtomValue(boardIdsAtom);
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
      {boardIds.map((hardwareId) => (
        <BoardTile key={hardwareId} hardwareId={hardwareId} onOpen={onOpen} />
      ))}
    </SimpleGrid>
  );
}
