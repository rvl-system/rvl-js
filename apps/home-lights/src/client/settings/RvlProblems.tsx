import { useFleetBoards } from 'rvl-setup/client';

import type { Light } from '../../common/messages.ts';
import { listRvlProblems, toRvlStaging } from '../../common/rvlLights.ts';
import { LightProblems } from './LightProblems.tsx';

export function RvlProblems({ lights }: { lights: Light[] }) {
  const boards = useFleetBoards();
  if (boards === undefined) {
    return null;
  }
  const staging = toRvlStaging(lights, boards);
  return (
    <LightProblems
      problems={listRvlProblems(staging.lights, staging.devices)}
    />
  );
}
