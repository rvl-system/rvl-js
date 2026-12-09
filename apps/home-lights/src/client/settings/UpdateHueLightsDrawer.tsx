import { HUE_BRIDGE_FILE, toHueStaging } from '../../common/hueLights.ts';
import type { HueBridge, Light } from '../../common/messages.ts';
import { reconcileHueLights } from '../connection.ts';
import {
  UpdateLightsDrawer,
  type VendorStaging,
} from './UpdateLightsDrawer.tsx';

// A light ID means nothing to a person, so a row shows it only when it
// changes, which a new pairing with the bridge does. Two devices can't claim
// one light ID, so a commit's result has no problem
const HUE_STAGING: VendorStaging<string> = {
  describeAddress: () => undefined,
  describeAddressChange: () => 'Paired again',
  listProblems: () => [],
  commit: reconcileHueLights,
  noneFound: 'No lights found.',
};

type Props = {
  opened: boolean;
  onClose: () => void;
  lights: Light[];
  hueBridge: HueBridge | null;
};

export function UpdateHueLightsDrawer({
  opened,
  onClose,
  lights,
  hueBridge,
}: Props) {
  const devices = hueBridge?.devices ?? null;
  const staging = toHueStaging(lights, devices ?? []);
  return (
    <UpdateLightsDrawer
      opened={opened}
      onClose={onClose}
      offText={
        hueBridge === null
          ? `No bridge is configured. The app reads one from ${HUE_BRIDGE_FILE} when it starts.`
          : undefined
      }
      waitingText="Waiting for the bridge"
      lights={staging.lights}
      devices={devices === null ? undefined : staging.devices}
      vendor={HUE_STAGING}
    />
  );
}
