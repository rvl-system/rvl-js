import { useFleetBoards } from 'rvl-setup/client';

import type { Light } from '../../common/messages.ts';
import { listRvlProblems, toRvlStaging } from '../../common/rvlLights.ts';
import { reconcileRvlLights } from '../connection.ts';
import {
  UpdateLightsDrawer,
  type VendorStaging,
} from './UpdateLightsDrawer.tsx';

const RVL_STAGING: VendorStaging<number> = {
  describeAddress: (channel) => `Channel ${channel}`,
  describeAddressChange: (from, to) => `Channel ${from} to ${to}`,
  listProblems: listRvlProblems,
  commit: reconcileRvlLights,
  noneFound: 'No boards found.',
};

type Props = {
  opened: boolean;
  onClose: () => void;
  lights: Light[];
  rvlEnabled: boolean;
};

export function UpdateRvlLightsDrawer({
  opened,
  onClose,
  lights,
  rvlEnabled,
}: Props) {
  const boards = useFleetBoards();
  const staging = toRvlStaging(lights, boards ?? []);
  return (
    <UpdateLightsDrawer
      opened={opened}
      onClose={onClose}
      offText={
        rvlEnabled
          ? undefined
          : 'RVL is off. Start the app with --interface to use it.'
      }
      waitingText="Waiting for the fleet"
      lights={staging.lights}
      devices={boards === undefined ? undefined : staging.devices}
      vendor={RVL_STAGING}
    />
  );
}
