import { useAtomValue } from 'jotai';

import { fleetBoardsAtom } from './state.ts';

// For an app's own use of the boards, beside the panel
export function useFleetBoards() {
  return useAtomValue(fleetBoardsAtom);
}
