import { Alert, Stack } from '@mantine/core';
import { IconAlertTriangle, IconPlugConnectedX } from '@tabler/icons-react';
import { useFleetBoards } from 'rvl-setup/client';

import { toHueStaging } from '../common/hueLights.ts';
import { type HueBridge, type Light } from '../common/messages.ts';
import { hasRvlProblem, toRvlStaging } from '../common/rvlLights.ts';
import {
  formatLightName,
  hasLightOutOfLine,
  listMissingLights,
} from '../common/stagedLights.ts';

type Props = {
  // The vendor's name, as each banner's title starts
  vendor: string;
  problem: boolean;
  missingNames: string[];
};

// A kind's two banners: red when its stored lights have a problem, and yellow
// when some are missing, by name
function LightBanners({ vendor, problem, missingNames }: Props) {
  if (!problem && missingNames.length === 0) {
    return null;
  }
  return (
    <Stack gap="xs" mb="md">
      {problem && (
        <Alert
          color="red"
          title={`${vendor} Configuration Error`}
          icon={<IconAlertTriangle />}
        />
      )}
      {missingNames.length > 0 && (
        <Alert
          color="yellow"
          title={`${vendor} lights missing`}
          icon={<IconPlugConnectedX />}
        >
          {missingNames.join(', ')}
        </Alert>
      )}
    </Stack>
  );
}

// Neither shows while the fleet can't be seen, when every light would count
// as missing
export function RvlBanners({ lights }: { lights: Light[] }) {
  const boards = useFleetBoards();
  if (boards === undefined) {
    return null;
  }
  const staging = toRvlStaging(lights, boards);
  return (
    <LightBanners
      vendor="RVL"
      problem={hasRvlProblem(staging.lights, staging.devices)}
      missingNames={listMissingLights(staging.lights, staging.devices).map(
        (light) => formatLightName(light.name)
      )}
    />
  );
}

type HueProps = { lights: Light[]; hueBridge: HueBridge | null };

// Neither shows with no bridge, or before its first listing
export function HueBanners({ lights, hueBridge }: HueProps) {
  if (hueBridge?.bulbs == null) {
    return null;
  }
  const staging = toHueStaging(lights, hueBridge.bulbs);
  return (
    <LightBanners
      vendor="Philips Hue"
      problem={hasLightOutOfLine(staging.lights, staging.devices)}
      missingNames={listMissingLights(staging.lights, staging.devices).map(
        (light) => formatLightName(light.name)
      )}
    />
  );
}
