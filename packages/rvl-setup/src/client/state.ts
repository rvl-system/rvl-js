import { atom, type PrimitiveAtom } from 'jotai';
import { atomFamily } from 'jotai-family';

import { type Board, type Fleet } from '../common/messages.ts';

export const socketAtom = atom<'connecting' | 'open' | 'closed'>('connecting');

export const fleetAtom = atom<Fleet | undefined>(undefined);

export const onlineAtom = atom(
  (get) => get(socketAtom) === 'open' && get(fleetAtom)?.connected === true
);

// The roster: the hardware IDs in the server's order, and one atom per board,
// keyed by hardware ID, so a change to one board re-renders its tile and the
// drawer and nothing else. A device ID can change under a board, and its
// hardware ID can't
export const boardIdsAtom = atom<string[]>([]);

export const boardFamily = atomFamily<string, PrimitiveAtom<Board | undefined>>(
  () => atom<Board | undefined>(undefined)
);

// Every board, or nothing while the fleet can't be seen: with no socket,
// while the server is off the fleet, and before its first listing
export const fleetBoardsAtom = atom((get) => {
  if (!get(onlineAtom) || get(fleetAtom)?.listed !== true) {
    return undefined;
  }
  return get(boardIdsAtom).flatMap((id) => get(boardFamily(id)) ?? []);
});
