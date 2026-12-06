// The wire between the server and the page, which bundles this module

import { Type } from 'typebox';

export const SOCKET_PATH = '/ws';

// Mantine's own names for a color scheme, so the page hands one over as it is
export const THEMES = ['auto', 'light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

const ClientRequestSchema = Type.Union([
  Type.Object({ type: Type.Literal('setTheme'), theme: Type.Enum(THEMES) }),
  Type.Object({ type: Type.Literal('rebootServer') }),
]);

export type ClientRequest = Type.Static<typeof ClientRequestSchema>;

// Enough of a refused request to answer it
export const NumberedMessageSchema = Type.Object({ requestId: Type.Integer() });

export const ClientMessageSchema = Type.Intersect([
  ClientRequestSchema,
  NumberedMessageSchema,
]);

export type Settings = { theme: Theme };

// rvlEnabled is whether the server was started with an interface
export type State = { settings: Settings; rvlEnabled: boolean };

// Nothing checks what the server sends, so it has types and no schemas
export type ServerMessage =
  | { type: 'state'; state: State }
  | { type: 'result'; requestId: number }
  | { type: 'result'; requestId: number; error: string };
