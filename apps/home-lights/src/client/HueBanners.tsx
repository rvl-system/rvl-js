import { toHueStaging } from '../common/hueLights.ts';
import { type HueBridge, type Light } from '../common/messages.ts';
import {
  formatLightName,
  hasLightOutOfLine,
  listMissingLights,
} from '../common/stagedLights.ts';
import { LightBanners } from './LightBanners.tsx';

type Props = { lights: Light[]; hueBridge: HueBridge | null };

// Neither shows with no bridge, or before its first listing
export function HueBanners({ lights, hueBridge }: Props) {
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
