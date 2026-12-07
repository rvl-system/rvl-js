import { Select, Stack } from '@mantine/core';
import { useState } from 'react';
import { ActionButton, DrawerFooter, FormDrawer } from 'rvl-components';

import { type Light, type Zone } from '../common/messages.ts';
import { formatLightName } from '../common/rvlLights.ts';
import { setLightZone } from './connection.ts';

// The option for no zone. A zone's option is its ID, which is never a word
const UNASSIGNED = 'unassigned';

function formatZoneOption(zoneId: number | null): string {
  return zoneId === null ? UNASSIGNED : String(zoneId);
}

function parseZoneOption(option: string): number | null {
  return option === UNASSIGNED ? null : Number(option);
}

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
        <Select
          label="Zone"
          data={[
            { value: UNASSIGNED, label: 'Unassigned' },
            ...zones.map((zone) => ({
              value: formatZoneOption(zone.id),
              label: zone.name,
            })),
          ]}
          value={formatZoneOption(zoneId)}
          allowDeselect={false}
          onChange={(option) => {
            if (option !== null) {
              setZoneId(parseZoneOption(option));
            }
          }}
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

// A light's zone, its one setting in the app. Its name and channel are its
// board's, set in Setup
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
