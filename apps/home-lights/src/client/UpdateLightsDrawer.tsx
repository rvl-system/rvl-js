import {
  Badge,
  Box,
  Button,
  Checkbox,
  Drawer,
  Group,
  Loader,
  Stack,
  Text,
} from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { useFleetBoards } from 'rvl-setup/client';

import { type Light } from '../common/messages.ts';
import {
  type Commit,
  describeSharedChannel,
  type FleetBoard,
  formatLightName,
  hasProblem,
  listSharedChannels,
  type Picks,
  planCommit,
} from '../common/rvlLights.ts';
import { askToDeleteLights } from './askToDeleteLights.tsx';
import { reconcileLights } from './connection.ts';
import { LightName } from './LightName.tsx';
import { keepOfferedPicks, type LightRow, listRows } from './lightRows.ts';

const NO_PICKS: Picks = { addHardwareIds: [], deleteLightIds: [] };

function toggle<Value>(values: Value[], value: Value): Value[] {
  return values.includes(value)
    ? values.filter((other) => other !== value)
    : [...values, value];
}

function describeCommit({ added, deleted, updated }: Commit): string {
  const counts: [string, number][] = [
    ['add', added.length],
    ['delete', deleted.length],
    ['update', updated.length],
  ];
  const text = counts
    .filter(([, count]) => count > 0)
    .map(([verb, count]) => `${verb} ${count}`)
    .join(', ');
  return text === ''
    ? 'Nothing to update'
    : text.charAt(0).toUpperCase() + text.slice(1);
}

// What the row's light has stored, and what the commit will change it to
function listRowDetails(row: LightRow): string[] {
  if (row.kind !== 'changing') {
    return [`Channel ${row.channel}`];
  }
  const { board } = row;
  return [
    board.channel === row.channel
      ? `Channel ${row.channel}`
      : `Channel ${row.channel} to ${board.channel}`,
    ...(board.nickname === row.name
      ? []
      : [`${formatLightName(row.name)} to ${formatLightName(board.nickname)}`]),
  ];
}

type RowProps = {
  row: LightRow;
  picks: Picks;
  onPick: (picks: Picks) => void;
};

function RowAction({ row, picks, onPick }: RowProps) {
  switch (row.kind) {
    case 'matching':
      return (
        <IconCheck
          color="var(--mantine-color-green-6)"
          aria-label="Matches its board"
        />
      );
    case 'changing':
      return (
        <Badge variant="light" color="blue">
          Update
        </Badge>
      );
    case 'missing':
      return (
        <Group gap="sm" wrap="nowrap">
          <Badge variant="light" color="yellow">
            Missing
          </Badge>
          <Checkbox
            label="Delete"
            checked={picks.deleteLightIds.includes(row.lightId)}
            onChange={() => {
              onPick({
                ...picks,
                deleteLightIds: toggle(picks.deleteLightIds, row.lightId),
              });
            }}
          />
        </Group>
      );
    case 'unadded':
      return (
        <Checkbox
          label="Add"
          checked={picks.addHardwareIds.includes(row.hardwareId)}
          onChange={() => {
            onPick({
              ...picks,
              addHardwareIds: toggle(picks.addHardwareIds, row.hardwareId),
            });
          }}
        />
      );
  }
}

function Row({ row, picks, onPick }: RowProps) {
  return (
    <Group justify="space-between" wrap="nowrap">
      <Box miw={0}>
        <LightName name={row.name} />
        {listRowDetails(row).map((detail) => (
          <Text key={detail} size="sm" c="dimmed">
            {detail}
          </Text>
        ))}
      </Box>
      <RowAction row={row} picks={picks} onPick={onPick} />
    </Group>
  );
}

type FormProps = {
  lights: Light[];
  boards: FleetBoard[];
  onSaved: () => void;
};

// Mounted only while the drawer is open with the fleet in view, so the picks
// are lost when it closes
function LightsForm({ lights, boards, onSaved }: FormProps) {
  const [picks, setPicks] = useState(NO_PICKS);
  const [saving, setSaving] = useState(false);
  const rows = listRows(lights, boards);
  const offered = keepOfferedPicks(picks, rows);
  if (offered !== picks) {
    setPicks(offered);
  }
  const commit = planCommit(lights, boards, offered);
  const changes =
    commit.added.length + commit.deleted.length + commit.updated.length;

  async function save(): Promise<void> {
    setSaving(true);
    const saved = await reconcileLights(offered);
    setSaving(false);
    if (saved) {
      onSaved();
    }
  }

  function confirm(): void {
    if (commit.deleted.length > 0) {
      askToDeleteLights(commit.deleted, () => {
        void save();
      });
    } else {
      void save();
    }
  }

  if (rows.length === 0) {
    return <Text c="dimmed">No boards found.</Text>;
  }
  return (
    <>
      <Stack flex={1}>
        {rows.map((row) => (
          <Row
            key={row.hardwareId}
            row={row}
            picks={offered}
            onPick={setPicks}
          />
        ))}
      </Stack>
      {/* Stays at the bottom while the rows scroll behind it, with what makes
          the result invalid, so a disabled button is never without its
          reason. The margin takes back the drawer body's own padding */}
      <Stack
        pos="sticky"
        bottom={0}
        gap="xs"
        py="md"
        mb="calc(var(--mantine-spacing-md) * -1)"
        bg="var(--mantine-color-body)"
      >
        {listSharedChannels(commit.result, boards).map((shared) => (
          <Text key={shared.channel} size="sm" c="red">
            {describeSharedChannel(shared)}
          </Text>
        ))}
        <Button
          fullWidth
          loading={saving}
          disabled={changes === 0 || hasProblem(commit.result, boards)}
          onClick={confirm}
        >
          {describeCommit(commit)}
        </Button>
      </Stack>
    </>
  );
}

type Props = {
  opened: boolean;
  onClose: () => void;
  lights: Light[];
  rvlEnabled: boolean;
};

export function UpdateLightsDrawer({
  opened,
  onClose,
  lights,
  rvlEnabled,
}: Props) {
  const boards = useFleetBoards();

  function renderBody() {
    if (!rvlEnabled) {
      return (
        <Text c="dimmed">
          RVL is off. Start the app with --interface to use it.
        </Text>
      );
    }
    if (boards === undefined) {
      return (
        <Group gap="sm">
          <Loader size="sm" />
          <Text c="dimmed">Waiting for the fleet</Text>
        </Group>
      );
    }
    return <LightsForm lights={lights} boards={boards} onSaved={onClose} />;
  }

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="right"
      size="md"
      title="Update Lights"
      // The body fills what the title leaves, so the form's button can sit at
      // the bottom of a short list too
      styles={{
        content: { display: 'flex', flexDirection: 'column' },
        body: { flex: 1, display: 'flex', flexDirection: 'column' },
      }}
    >
      {renderBody()}
    </Drawer>
  );
}
