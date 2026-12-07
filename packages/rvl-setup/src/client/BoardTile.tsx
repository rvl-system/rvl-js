import { Badge, Card, Group, UnstyledButton } from '@mantine/core';
import { useAtomValue } from 'jotai';

import { BoardName } from './BoardName.tsx';
import { IdentifyButton } from './IdentifyButton.tsx';
import { boardFamily } from './state.ts';

type Props = {
  hardwareId: string;
  onOpen: (hardwareId: string) => void;
};

export function BoardTile({ hardwareId, onOpen }: Props) {
  const board = useAtomValue(boardFamily(hardwareId));
  if (board === undefined) {
    return null;
  }
  return (
    <Card
      withBorder
      padding="md"
      style={{ opacity: board.answering ? 1 : 0.5 }}
    >
      <Group justify="space-between" wrap="nowrap">
        <UnstyledButton
          onClick={() => {
            onOpen(hardwareId);
          }}
          style={{ flex: 1, minWidth: 0 }}
        >
          <BoardName board={board} />
          {!board.answering && (
            <Badge color="gray" size="sm">
              Not answering
            </Badge>
          )}
        </UnstyledButton>
        <IdentifyButton hardwareId={hardwareId} />
      </Group>
    </Card>
  );
}
