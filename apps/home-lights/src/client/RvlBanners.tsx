import { useFleetBoards } from 'rvl-setup/client';

import type { Light } from '../common/messages.ts';
import { listRvlProblems, toRvlStaging } from '../common/rvlLights.ts';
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
      problem={listRvlProblems(staging.lights, staging.devices).length > 0}
      missingNames={listMissingLights(staging.lights, staging.devices).map(
        (light) => formatLightName(light.name)
      )}
    />
  );
}
