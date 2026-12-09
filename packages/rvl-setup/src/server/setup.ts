import type { WebSocket as Socket } from '@fastify/websocket';
import type { FastifyInstance } from 'fastify';
import { Compile } from 'typebox/compile';

import {
  type Board,
  type ClientMessage,
  ClientMessageSchema,
  NumberedMessageSchema,
  type ServerMessage,
  SOCKET_PATH,
} from '../common/messages.ts';
import {
  configureBoard,
  getBoards,
  getFleet,
  identifyBoard,
  startFleet,
} from './fleet.ts';

// The host registers @fastify/websocket before this, and listens after
type SetupOptions = {
  server: FastifyInstance;
  networkInterface: string;
  onFleetError: (error: Error) => void;
  // Called after every listing and every board's answer
  onBoardsChange: (boards: Board[]) => void;
};

const clients = new Set<Socket>();

const clientMessageValidator = Compile(ClientMessageSchema);
const numberedMessageValidator = Compile(NumberedMessageSchema);

function send(socket: Socket, message: ServerMessage): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function broadcastChange(what: 'fleet' | 'boards'): void {
  const message: ServerMessage =
    what === 'fleet'
      ? { type: 'fleet', fleet: getFleet() }
      : { type: 'boards', boards: getBoards() };
  for (const client of clients) {
    send(client, message);
  }
}

function readText(data: Buffer | ArrayBuffer | Buffer[]): string {
  if (Array.isArray(data)) {
    return Buffer.concat(data).toString();
  }
  if (data instanceof ArrayBuffer) {
    return Buffer.from(data).toString();
  }
  return data.toString();
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

// Logged as well as answered, so a refusal can be read in the host's own
// log. A message that fails its schema is logged by its own warning
function refuseRequest(
  socket: Socket,
  { type, requestId }: ClientMessage,
  error: string
): void {
  console.error(`Refused ${type}: ${error}`);
  send(socket, { type: 'result', requestId, error });
}

async function handleRequest(
  socket: Socket,
  message: ClientMessage
): Promise<void> {
  try {
    const board =
      message.type === 'identify'
        ? await identifyBoard(message.hardwareId)
        : await configureBoard(message);
    send(socket, { type: 'result', requestId: message.requestId, board });
  } catch (error) {
    refuseRequest(
      socket,
      message,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
}

// A request that fails its schema is still answered when its number can be
// read, so the page isn't left waiting
function handleMessage(socket: Socket, message: unknown): void {
  if (clientMessageValidator.Check(message)) {
    void handleRequest(socket, message);
    return;
  }
  console.warn('Got a message the server does not understand');
  if (numberedMessageValidator.Check(message)) {
    send(socket, {
      type: 'result',
      requestId: message.requestId,
      error: 'The server does not understand the request',
    });
  }
}

function onSocketOpen(socket: Socket): void {
  clients.add(socket);
  send(socket, { type: 'hello', fleet: getFleet(), boards: getBoards() });
  socket.on('message', (data, isBinary) => {
    handleMessage(socket, isBinary ? undefined : parseJson(readText(data)));
  });
  socket.on('close', () => {
    clients.delete(socket);
  });
}

export function startFleetAndSetup({
  server,
  networkInterface,
  onFleetError,
  onBoardsChange,
}: SetupOptions): void {
  server.get(SOCKET_PATH, { websocket: true }, onSocketOpen);
  startFleet({
    networkInterface,
    onChange: (what) => {
      broadcastChange(what);
      if (what === 'boards') {
        // Queued, since a board's answer arrives inside a request's try,
        // which would turn the host's throw into a failed request
        queueMicrotask(() => {
          onBoardsChange(getBoards());
        });
      }
    },
    onError: onFleetError,
  });
}
