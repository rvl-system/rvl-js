// The wire between the server and the page, which bundles this module

import { Type } from 'typebox';

import { type Pattern, PatternDraftSchema } from './patterns.ts';

export const SOCKET_PATH = '/ws';

// Mantine's own names for a color scheme, so the page hands one over as it is
export const THEMES = ['auto', 'light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

const ClientRequestSchema = Type.Union([
  Type.Object({ type: Type.Literal('setTheme'), theme: Type.Enum(THEMES) }),
  Type.Object({ type: Type.Literal('rebootServer') }),
  // One commit: the boards to add, the lights to delete, and every light whose
  // board has another channel or name brought in line
  Type.Object({
    type: Type.Literal('reconcileLights'),
    addHardwareIds: Type.Array(Type.String()),
    deleteLightIds: Type.Array(Type.Integer()),
  }),
  Type.Object({ type: Type.Literal('deleteLight'), id: Type.Integer() }),
  Type.Object({
    type: Type.Literal('createPattern'),
    pattern: PatternDraftSchema,
  }),
  Type.Object({
    type: Type.Literal('updatePattern'),
    id: Type.Integer(),
    pattern: PatternDraftSchema,
  }),
  Type.Object({ type: Type.Literal('deletePattern'), id: Type.Integer() }),
]);

export type ClientRequest = Type.Static<typeof ClientRequestSchema>;

// Enough of a refused request to answer it
export const NumberedMessageSchema = Type.Object({ requestId: Type.Integer() });

export const ClientMessageSchema = Type.Intersect([
  ClientRequestSchema,
  NumberedMessageSchema,
]);

export type Settings = { theme: Theme };

// An RVL light is a board, known by its hardware ID. Its channel and name are
// the board's as of the last commit, and don't follow the board by themselves
export type Light = {
  id: number;
  hardwareId: string;
  channel: number;
  name: string;
};

// rvlEnabled is whether the server was started with an interface. The lights
// and the patterns are each in the order they were added
export type State = {
  settings: Settings;
  rvlEnabled: boolean;
  lights: Light[];
  patterns: Pattern[];
};

// Nothing checks what the server sends, so it has types and no schemas
export type ServerMessage =
  | { type: 'state'; state: State }
  | { type: 'result'; requestId: number }
  | { type: 'result'; requestId: number; error: string };
