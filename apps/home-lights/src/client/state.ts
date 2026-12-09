import { atom } from 'jotai';

import type { State } from '../common/messages.ts';

// Undefined until the server's first state, which every later one replaces
export const stateAtom = atom<State>();

export const connectedAtom = atom(false);
