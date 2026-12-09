import { Stack } from '@mantine/core';
import { useState } from 'react';
import {
  ActionButton,
  ChoiceField,
  DrawerFooter,
  FormDrawer,
} from 'rvl-components';

import { type Light, type Zone } from '../../common/messages.ts';
import { formatLightName } from '../../common/stagedLights.ts';
import { setLightZone } from '../connection.ts';

type FormProps = { light: Light; zones: Zone[]; onSaved: () => void };

// Mounted while the drawer is open, so it keeps the zone it opened with
function LightForm({ light, zones, onSaved }: FormProps) {
  const [zoneId, setZoneId] = useState(light.zoneId);

  async function save(): Promise<void> {
    if (await setLightZone(light.id, zoneId)) {
      onSaved();
    }
  }

  return (
    <>
      <Stack flex={1}>
        <ChoiceField
          label="Zone"
          noneLabel="Unassigned"
          choices={zones}
          defaultValue={light.zoneId}
          onChange={setZoneId}
        />
      </Stack>
      <DrawerFooter>
        <ActionButton filled label="Save light" action={save} />
      </DrawerFooter>
    </>
  );
}

type Props = {
  opened: boolean;
  onClose: () => void;
  // Kept through the slide-out, so none only before the first edit
  light: Light | undefined;
  zones: Zone[];
};

// A light's zone, its one setting in the app. Its name, and a strip's
// channel, are its device's
export function LightDrawer({ opened, onClose, light, zones }: Props) {
  return (
    <FormDrawer
      opened={opened}
      onClose={onClose}
      title={light === undefined ? '' : `Edit "${formatLightName(light.name)}"`}
    >
      {light !== undefined && (
        <LightForm
          key={light.id}
          light={light}
          zones={zones}
          onSaved={onClose}
        />
      )}
    </FormDrawer>
  );
}
