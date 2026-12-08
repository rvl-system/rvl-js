// The wire between the server and the page, which bundles this module

import { Type } from 'typebox';

import { type Pattern, PatternDraftSchema } from './patterns.ts';

export const SOCKET_PATH = '/ws';

// Mantine's own names for a color scheme, so the page hands one over as it is
export const THEMES = ['auto', 'light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

// A light's pattern in a scene. A light of the scene's zone with none is off
const LightPatternSchema = Type.Object({
  lightId: Type.Integer(),
  patternId: Type.Integer(),
});

export type LightPattern = Type.Static<typeof LightPatternSchema>;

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
  // A zone's ID, or null for none
  Type.Object({
    type: Type.Literal('setLightZone'),
    id: Type.Integer(),
    zoneId: Type.Union([Type.Integer(), Type.Null()]),
  }),
  Type.Object({ type: Type.Literal('createZone'), name: Type.String() }),
  Type.Object({
    type: Type.Literal('renameZone'),
    id: Type.Integer(),
    name: Type.String(),
  }),
  Type.Object({ type: Type.Literal('deleteZone'), id: Type.Integer() }),
  Type.Object({
    type: Type.Literal('setZonePower'),
    id: Type.Integer(),
    power: Type.Boolean(),
  }),
  Type.Object({
    type: Type.Literal('createScene'),
    zoneId: Type.Integer(),
    name: Type.String(),
    lightPatterns: Type.Array(LightPatternSchema),
  }),
  Type.Object({
    type: Type.Literal('updateScene'),
    id: Type.Integer(),
    name: Type.String(),
    lightPatterns: Type.Array(LightPatternSchema),
  }),
  Type.Object({ type: Type.Literal('deleteScene'), id: Type.Integer() }),
  Type.Object({ type: Type.Literal('selectScene'), id: Type.Integer() }),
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
// the board's as of the last commit, and don't follow the board by themselves.
// A light in no zone has a null zone ID
export type Light = {
  id: number;
  hardwareId: string;
  channel: number;
  name: string;
  zoneId: number | null;
};

// A zone with no current scene has a null one
export type Zone = {
  id: number;
  name: string;
  power: boolean;
  currentSceneId: number | null;
};

export type Scene = {
  id: number;
  zoneId: number;
  name: string;
  lightPatterns: LightPattern[];
};

// rvlEnabled is whether the server was started with an interface. The zones,
// the scenes, the lights and the patterns are each in the order they were
// added
export type State = {
  settings: Settings;
  rvlEnabled: boolean;
  zones: Zone[];
  scenes: Scene[];
  lights: Light[];
  patterns: Pattern[];
};

// Nothing checks what the server sends, so it has types and no schemas
export type ServerMessage =
  | { type: 'state'; state: State }
  | { type: 'result'; requestId: number }
  | { type: 'result'; requestId: number; error: string };
