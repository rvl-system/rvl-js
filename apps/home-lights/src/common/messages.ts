// The wire between the server and the page, which bundles this module

import { Type } from 'typebox';

export const SOCKET_PATH = '/ws';

// Mantine's own names for a color scheme, so the page hands one over as it is
export const THEMES = ['auto', 'light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

export const ClientMessageSchema = Type.Object({
  type: Type.Literal('setTheme'),
  requestId: Type.Integer(),
  theme: Type.Enum(THEMES),
});

// Enough of a refused request to answer it
export const NumberedMessageSchema = Type.Object({ requestId: Type.Integer() });

export type ClientRequest = Omit<
  Type.Static<typeof ClientMessageSchema>,
  'requestId'
>;

export type Settings = { theme: Theme };

export type State = { settings: Settings };

// Nothing checks what the server sends, so it has types and no schemas
export type ServerMessage =
  | { type: 'state'; state: State }
  | { type: 'result'; requestId: number }
  | { type: 'result'; requestId: number; error: string };
