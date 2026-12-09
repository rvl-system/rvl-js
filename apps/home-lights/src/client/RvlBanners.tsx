import { useFleetBoards } from 'rvl-setup/client';

import type { Light } from '../common/messages.ts';
import { hasRvlProblem, toRvlStaging } from '../common/rvlLights.ts';
import { formatLightName, listMissingLights } from '../common/stagedLights.ts';
import { LightBanners } from './LightBanners.tsx';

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
