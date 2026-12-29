import { listHueProblems, toHueStaging } from '../common/hueLights.ts';
import type { HueBridge, Light } from '../common/messages.ts';
import { formatLightName, listMissingLights } from '../common/stagedLights.ts';
import { LightBanners } from './LightBanners.tsx';

type Props = { lights: Light[]; hueBridge: HueBridge | null };

// Neither shows with no bridge, or before its first listing
export function HueBanners({ lights, hueBridge }: Props) {
  if (hueBridge?.devices == null) {
    return null;
  }
  const staging = toHueStaging(lights, hueBridge.devices);
  return (
    <LightBanners
      vendor="Philips Hue"
      problem={listHueProblems(staging.lights, staging.devices).length > 0}
      missingNames={listMissingLights(staging.lights, staging.devices).map(
        (light) => formatLightName(light.name)
      )}
    />
  );
}
