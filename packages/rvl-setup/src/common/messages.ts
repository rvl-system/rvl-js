// The wire between the server and the page. The page bundles this module,
// so of rvl-node it imports the constants alone. The server assigns
// rvl-node's NodeStatus into Board, which keeps the two in step at compile
// time

import { COLOR_ORDERS, DIRECTIONS } from 'rvl-node/constants';
import { Type } from 'typebox';

export const SOCKET_PATH = '/rvl-setup/ws';

// The properties a board can be configured with, by type. What a value may
// be is left to rvl-node, whose refusal says what is wrong with it
const BoardPropertiesSchema = Type.Object({
  channel: Type.Integer(),
  brightness: Type.Integer(),
  pixelCount: Type.Integer(),
  colorOrder: Type.Enum(COLOR_ORDERS),
  statusLedBrightness: Type.Integer(),
  nickname: Type.String(),
  currentLimit: Type.Integer(),
  pixelOffset: Type.Integer(),
  direction: Type.Enum(DIRECTIONS),
});

type BoardProperties = Type.Static<typeof BoardPropertiesSchema>;

export type Property = keyof BoardProperties;

// One variant per property, so the value's type follows the property
function buildConfigureSchema<P extends Property>(property: P) {
  return Type.Object({
    type: Type.Literal('configure'),
    requestId: Type.Integer(),
    hardwareId: Type.String(),
    property: Type.Literal(property),
    value: BoardPropertiesSchema.properties[property],
  });
}

const ConfigureMessageSchema = Type.Union([
  buildConfigureSchema('channel'),
  buildConfigureSchema('brightness'),
  buildConfigureSchema('pixelCount'),
  buildConfigureSchema('colorOrder'),
  buildConfigureSchema('statusLedBrightness'),
  buildConfigureSchema('nickname'),
  buildConfigureSchema('currentLimit'),
  buildConfigureSchema('pixelOffset'),
  buildConfigureSchema('direction'),
]);

export type ConfigureMessage = Type.Static<typeof ConfigureMessageSchema>;

export const ClientMessageSchema = Type.Union([
  Type.Object({
    type: Type.Literal('identify'),
    requestId: Type.Integer(),
    hardwareId: Type.String(),
  }),
  ConfigureMessageSchema,
]);

export type ClientMessage = Type.Static<typeof ClientMessageSchema>;

// Enough of a refused request to answer it
export const NumberedMessageSchema = Type.Object({ requestId: Type.Integer() });

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type ClientRequest = DistributiveOmit<ClientMessage, 'requestId'>;

export type ConfigureFields = DistributiveOmit<
  ConfigureMessage,
  'type' | 'requestId' | 'hardwareId'
>;

export type Board = BoardProperties & {
  deviceId: number;
  hardwareId: string;
  capabilities: { [P in Property]: boolean };
  answering: boolean;
};

// listed is whether the server has finished a listing. Until it has, a roster
// with no boards says nothing about the fleet
export type Fleet = { interface: string; listed: boolean } & (
  { connected: true; deviceId: number } | { connected: false }
);

// Nothing checks what the server sends, so it has types and no schemas
export type ServerMessage =
  | { type: 'hello'; fleet: Fleet; boards: Board[] }
  | { type: 'fleet'; fleet: Fleet }
  | { type: 'boards'; boards: Board[] }
  | { type: 'result'; requestId: number; board: Board }
  | { type: 'result'; requestId: number; error: string };
