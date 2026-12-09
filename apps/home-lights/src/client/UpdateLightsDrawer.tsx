import {
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  Loader,
  Stack,
  Text,
} from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { DrawerFooter, FormDrawer } from 'rvl-components';

import {
  type Commit,
  type Device,
  formatLightName,
  type Picks,
  planCommit,
  type StagedLight,
} from '../common/stagedLights.ts';
import { askToDelete } from './askToDelete.tsx';
import { LightName } from './LightName.tsx';
import { keepOfferedPicks, type LightRow, listRows } from './lightRows.ts';

// What a kind of light tells the drawer about itself
export type StagingKind<Address> = {
  // A row's detail for an address that stays, if it has one to show
  describeAddress: (address: Address) => string | undefined;
  // A row's detail for an address the commit changes
  describeAddressChange: (from: Address, to: Address) => string;
  // What makes a commit's result invalid, each in words
  listProblems: (
    result: Device<Address>[],
    devices: Device<Address>[]
  ) => string[];
  commit: (picks: Picks) => Promise<boolean>;
  // With no light stored and no device listed
  noneFound: string;
};

const NO_PICKS: Picks = { addHardwareIds: [], deleteLightIds: [] };

function toggle<Value>(values: Value[], value: Value): Value[] {
  return values.includes(value)
    ? values.filter((other) => other !== value)
    : [...values, value];
}

function describeCommit<Address>({
  added,
  deleted,
  updated,
}: Commit<Address>): string {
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
function listRowDetails<Address>(
  row: LightRow<Address>,
  kind: StagingKind<Address>
): string[] {
  const addressDetail =
    row.kind === 'changing' && row.device.address !== row.address
      ? kind.describeAddressChange(row.address, row.device.address)
      : kind.describeAddress(row.address);
  const nameDetail =
    row.kind === 'changing' && row.device.name !== row.name
      ? `${formatLightName(row.name)} to ${formatLightName(row.device.name)}`
      : undefined;
  return [addressDetail, nameDetail].filter((detail) => detail !== undefined);
}

type RowProps<Address> = {
  row: LightRow<Address>;
  picks: Picks;
  onPick: (picks: Picks) => void;
};

function RowAction<Address>({ row, picks, onPick }: RowProps<Address>) {
  switch (row.kind) {
    case 'matching':
      return (
        <IconCheck
          color="var(--mantine-color-green-6)"
          aria-label="Matches its device"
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

function Row<Address>({
  row,
  picks,
  onPick,
  kind,
}: RowProps<Address> & { kind: StagingKind<Address> }) {
  return (
    <Group justify="space-between" wrap="nowrap">
      <Box miw={0}>
        <LightName name={row.name} />
        {listRowDetails(row, kind).map((detail) => (
          <Text key={detail} size="sm" c="dimmed">
            {detail}
          </Text>
        ))}
      </Box>
      <RowAction row={row} picks={picks} onPick={onPick} />
    </Group>
  );
}

type FormProps<Address> = {
  lights: StagedLight<Address>[];
  devices: Device<Address>[];
  kind: StagingKind<Address>;
  onSaved: () => void;
};

// Mounted only while the drawer is open with the devices listed, so the picks
// are lost when it closes
function LightsForm<Address>({
  lights,
  devices,
  kind,
  onSaved,
}: FormProps<Address>) {
  const [picks, setPicks] = useState(NO_PICKS);
  const [saving, setSaving] = useState(false);
  const rows = listRows(lights, devices);
  const offered = keepOfferedPicks(picks, rows);
  if (offered !== picks) {
    setPicks(offered);
  }
  const commit = planCommit(lights, devices, offered);
  const changes =
    commit.added.length + commit.deleted.length + commit.updated.length;
  const problems = kind.listProblems(commit.result, devices);

  async function save(): Promise<void> {
    setSaving(true);
    const saved = await kind.commit(offered);
    setSaving(false);
    if (saved) {
      onSaved();
    }
  }

  function confirm(): void {
    if (commit.deleted.length > 0) {
      askToDelete(
        'light',
        commit.deleted.map((light) => formatLightName(light.name)),
        () => {
          void save();
        }
      );
    } else {
      void save();
    }
  }

  if (rows.length === 0) {
    return <Text c="dimmed">{kind.noneFound}</Text>;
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
            kind={kind}
          />
        ))}
      </Stack>
      {/* What makes the result invalid stays with the button, so a disabled
          button is never without its reason */}
      <DrawerFooter>
        {problems.map((problem) => (
          <Text key={problem} size="sm" c="red">
            {problem}
          </Text>
        ))}
        <Button
          fullWidth
          loading={saving}
          disabled={changes === 0 || problems.length > 0}
          onClick={confirm}
        >
          {describeCommit(commit)}
        </Button>
      </DrawerFooter>
    </>
  );
}

type Props<Address> = {
  opened: boolean;
  onClose: () => void;
  // Why the devices can't be listed at all, shown in place of the rows
  offText: string | undefined;
  // Shown until the first listing
  waitingText: string;
  lights: StagedLight<Address>[];
  // Undefined until the first listing
  devices: Device<Address>[] | undefined;
  kind: StagingKind<Address>;
};

// A kind's lights against its devices, with adds and deletes staged and saved
// by one commit
export function UpdateLightsDrawer<Address>({
  opened,
  onClose,
  offText,
  waitingText,
  lights,
  devices,
  kind,
}: Props<Address>) {
  function renderBody() {
    if (offText !== undefined) {
      return <Text c="dimmed">{offText}</Text>;
    }
    if (devices === undefined) {
      return (
        <Group gap="sm">
          <Loader size="sm" />
          <Text c="dimmed">{waitingText}</Text>
        </Group>
      );
    }
    return (
      <LightsForm
        lights={lights}
        devices={devices}
        kind={kind}
        onSaved={onClose}
      />
    );
  }

  return (
    <FormDrawer opened={opened} onClose={onClose} title="Update Lights">
      {renderBody()}
    </FormDrawer>
  );
}
