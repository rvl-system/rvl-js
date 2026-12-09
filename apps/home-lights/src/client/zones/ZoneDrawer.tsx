import { Stack } from '@mantine/core';
import { useState } from 'react';
import {
  ActionButton,
  DrawerFooter,
  FormDrawer,
  NameField,
} from 'rvl-components';

import type { Zone } from '../../common/messages.ts';
import { createZone, renameZone } from '../connection.ts';

type FormProps = {
  // The zone being renamed, or none for a new one
  zone: Zone | undefined;
  takenNames: string[];
  onSaved: () => void;
};

// Mounted while the drawer is open, so it keeps the name it opened with
function ZoneForm({ zone, takenNames, onSaved }: FormProps) {
  // The name to store, or nothing while the field has none
  const [name, setName] = useState(zone?.name);

  async function save(): Promise<void> {
    if (name === undefined) {
      return;
    }
    const saved = await (zone === undefined
      ? createZone(name)
      : renameZone(zone.id, name));
    if (saved) {
      onSaved();
    }
  }

  return (
    <>
      <Stack flex={1}>
        <NameField
          label="Descriptive name for the room or area"
          placeholder="e.g. Kitchen"
          defaultValue={zone?.name}
          takenNames={takenNames}
          onChange={setName}
        />
      </Stack>
      <DrawerFooter>
        <ActionButton
          filled
          label={zone === undefined ? 'Create zone' : 'Save zone'}
          disabled={name === undefined}
          action={save}
        />
      </DrawerFooter>
    </>
  );
}

type Props = {
  opened: boolean;
  onClose: () => void;
  // The zone to rename, or none to create one
  zone: Zone | undefined;
  zones: Zone[];
};

export function ZoneDrawer({ opened, onClose, zone, zones }: Props) {
  return (
    <FormDrawer
      opened={opened}
      onClose={onClose}
      title={zone === undefined ? 'Create zone' : `Edit "${zone.name}"`}
    >
      <ZoneForm
        key={zone?.id ?? 'new'}
        zone={zone}
        takenNames={zones
          .filter((other) => other.id !== zone?.id)
          .map((other) => other.name)}
        onSaved={onClose}
      />
    </FormDrawer>
  );
}
