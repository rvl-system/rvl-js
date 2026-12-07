import { useAtomValue } from 'jotai';
import { ActionButton } from 'rvl-components';

import { identifyBoard } from './connection.ts';
import { onlineAtom } from './state.ts';

export function IdentifyButton({ hardwareId }: { hardwareId: string }) {
  const online = useAtomValue(onlineAtom);
  return (
    <ActionButton
      label="Identify"
      disabled={!online}
      action={() => identifyBoard(hardwareId)}
    />
  );
}
