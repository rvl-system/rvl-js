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
  // One commit of a vendor's lights: the devices to add, the lights to delete,
  // and every light whose device has another name or address brought in line
  Type.Object({
    type: Type.Literal('reconcileRvlLights'),
    addHardwareIds: Type.Array(Type.String()),
    deleteLightIds: Type.Array(Type.Integer()),
  }),
  Type.Object({
    type: Type.Literal('reconcileHueLights'),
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

// A light is a device known by its hardware ID: a board's, or the Zigbee MAC
// of a bulb or an outlet. Its name and address are the device's as of the last
// commit, and don't follow the device by themselves. A light in no zone has a
// null zone ID
type LightBase = {
  id: number;
  hardwareId: string;
  name: string;
  zoneId: number | null;
};

export type StripLight = LightBase & { kind: 'strip'; channel: number };

// Each has the bridge's v2 ID for its light, which a request to it needs
export type BulbLight = LightBase & { kind: 'bulb'; bridgeLightId: string };
export type OutletLight = LightBase & { kind: 'outlet'; bridgeLightId: string };

export type Light = StripLight | BulbLight | OutletLight;

// A light as the bridge last listed it, a bulb or an outlet
export type HueDevice = {
  kind: 'bulb' | 'outlet';
  hardwareId: string;
  lightId: string;
  name: string;
};

// The bridge named in the server's file. Its devices are null until its first
// listing
export type HueBridge = { address: string; devices: HueDevice[] | null };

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

// rvlEnabled is whether the server was started with an interface, and
// hueBridge is null when no file names a bridge. The zones, the scenes, the
// lights and the patterns are each in the order they were added
export type State = {
  settings: Settings;
  rvlEnabled: boolean;
  hueBridge: HueBridge | null;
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
