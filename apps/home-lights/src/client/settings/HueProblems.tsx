import { listHueProblems, toHueStaging } from '../../common/hueLights.ts';
import type { HueBridge, Light } from '../../common/messages.ts';
import { LightProblems } from './LightProblems.tsx';

type Props = { lights: Light[]; hueBridge: HueBridge | null };

export function HueProblems({ lights, hueBridge }: Props) {
  if (hueBridge?.devices == null) {
    return null;
  }
  const staging = toHueStaging(lights, hueBridge.devices);
  return (
    <LightProblems
      problems={listHueProblems(staging.lights, staging.devices)}
    />
  );
}
