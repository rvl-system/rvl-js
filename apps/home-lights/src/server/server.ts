import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import fastifyStatic from '@fastify/static';
import fastifyWebsocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import { startFleetAndSetup } from 'rvl-setup/server';
import { Compile } from 'typebox/compile';

import {
  ClientMessageSchema,
  type ClientRequest,
  NumberedMessageSchema,
  type ServerMessage,
  SOCKET_PATH,
  type State,
} from '../common/messages.ts';
import { openDatabase } from './database.ts';
import { readHueBridgeFile } from './hueBridgeFile.ts';
import {
  getHueBridge,
  reconcileHueLights,
  watchHueBridge,
} from './hueLights.ts';
import {
  deleteLight,
  getLights,
  reconcileRvlLights,
  setLightZone,
  storeFleetBoards,
} from './lights.ts';
import {
  refusePatternsLightsCantUse,
  refuseTypeLightsCantUse,
} from './patternChecks.ts';
import {
  createPattern,
  deletePattern,
  getPatterns,
  updatePattern,
} from './patterns.ts';
import { refreshLights } from './refresh.ts';
import {
  createScene,
  deleteScene,
  getScenes,
  selectScene,
  updateScene,
} from './scenes.ts';
import { getSettings, setTheme } from './settings.ts';
import {
  createZone,
  deleteZone,
  getZones,
  renameZone,
  setZonePower,
} from './zones.ts';

const PACKAGE_DIR = join(import.meta.dirname, '../..');
const CLIENT_DIR = join(PACKAGE_DIR, 'dist/client');
const VITE_CONFIG = join(PACKAGE_DIR, 'vite.config.mjs');
const INDEX_HTML = join(PACKAGE_DIR, 'src/client/index.html');

type ServerOptions = {
  port: number;
  // RVL is off without one
  networkInterface: string | undefined;
  dev: boolean;
  onFleetError: (error: Error) => void;
};

type Socket = fastifyWebsocket.WebSocket;

const clients = new Set<Socket>();
let rvlEnabled = false;

const clientMessageValidator = Compile(ClientMessageSchema);
const numberedMessageValidator = Compile(NumberedMessageSchema);

function getState(): State {
  return {
    settings: getSettings(),
    rvlEnabled,
    hueBridge: getHueBridge(),
    zones: getZones(),
    scenes: getScenes(),
    lights: getLights(),
    patterns: getPatterns(),
  };
}

function send(socket: Socket, message: ServerMessage): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function broadcastState(state: State): void {
  const message: ServerMessage = { type: 'state', state };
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

// The answer is written before the exit, so the page doesn't show the reboot
// as a failed request. Nothing here starts the app again: systemd does
function answerThenExit(socket: Socket, requestId: number): void {
  const answer: ServerMessage = { type: 'result', requestId };
  socket.send(JSON.stringify(answer), () => {
    process.exit(0);
  });
}

// Throws to refuse a request, in words for the page
function applyRequest(
  request: Exclude<ClientRequest, { type: 'rebootServer' }>
): void {
  switch (request.type) {
    case 'setTheme':
      setTheme(request.theme);
      break;
    case 'reconcileRvlLights':
      reconcileRvlLights(request);
      break;
    case 'reconcileHueLights':
      reconcileHueLights(request);
      break;
    case 'deleteLight':
      deleteLight(request.id);
      break;
    case 'setLightZone':
      setLightZone(request.id, request.zoneId);
      break;
    case 'createZone':
      createZone(request.name);
      break;
    case 'renameZone':
      renameZone(request.id, request.name);
      break;
    case 'deleteZone':
      deleteZone(request.id);
      break;
    case 'setZonePower':
      setZonePower(request.id, request.power);
      break;
    case 'createScene':
      refusePatternsLightsCantUse(request.lightPatterns);
      createScene(request.zoneId, request.name, request.lightPatterns);
      break;
    case 'updateScene':
      refusePatternsLightsCantUse(request.lightPatterns);
      updateScene(request.id, request.name, request.lightPatterns);
      break;
    case 'deleteScene':
      deleteScene(request.id);
      break;
    case 'selectScene':
      selectScene(request.id);
      break;
    case 'createPattern':
      createPattern(request.pattern);
      break;
    case 'updatePattern':
      refuseTypeLightsCantUse(request.id, request.pattern.type);
      updatePattern(request.id, request.pattern);
      break;
    case 'deletePattern':
      deletePattern(request.id);
      break;
  }
}

// Logged as well as answered, so a refusal can be read in the server's own
// log. A message that fails its schema is logged by its own warning
function refuseRequest(
  socket: Socket,
  { type, requestId }: { type: string; requestId: number },
  error: string
): void {
  console.error(`Refused ${type}: ${error}`);
  send(socket, { type: 'result', requestId, error });
}

// A handler runs to its end before the next message is read, so requests
// are handled one at a time. A request that fails its schema is still
// answered when its number can be read, so the page isn't left waiting
function handleMessage(socket: Socket, message: unknown): void {
  if (!clientMessageValidator.Check(message)) {
    console.warn('Got a message the server does not understand');
    if (numberedMessageValidator.Check(message)) {
      send(socket, {
        type: 'result',
        requestId: message.requestId,
        error: 'The server does not understand the request',
      });
    }
    return;
  }
  const { requestId } = message;
  if (message.type === 'rebootServer') {
    answerThenExit(socket, requestId);
    return;
  }
  try {
    applyRequest(message);
  } catch (error) {
    refuseRequest(
      socket,
      message,
      error instanceof Error ? error.message : 'Unknown error'
    );
    return;
  }
  // One read, so what the pages show and what the lights are sent agree. A
  // throw in the refresh is a bug, not a refused request
  const state = getState();
  broadcastState(state);
  send(socket, { type: 'result', requestId });
  if (message.type !== 'setTheme') {
    refreshLights(state);
  }
}

async function serveBuiltClient(server: FastifyInstance): Promise<void> {
  if (!existsSync(CLIENT_DIR)) {
    throw new Error(
      `No built client at ${CLIENT_DIR}. Run npm run build first`
    );
  }
  await server.register(fastifyStatic, { root: CLIENT_DIR });
}

// Vite and middie load only here, so a start without --dev never imports
// them. Vite's own HTML serving stays off: its fallback answers any GET,
// a socket's upgrade included, which passes through the middlewares too
async function serveDevClient(server: FastifyInstance): Promise<void> {
  const [{ createServer }, { default: middie }] = await Promise.all([
    import('vite'),
    import('@fastify/middie'),
  ]);
  // Loaded natively: the default bundles the config to a temp file that
  // node --watch sees come and go, restarting forever
  const vite = await createServer({
    configFile: VITE_CONFIG,
    configLoader: 'native',
    server: { middlewareMode: true },
    appType: 'custom',
  });
  await server.register(middie);
  server.use(vite.middlewares);
  server.get('/', async (request, reply) => {
    const html = await readFile(INDEX_HTML, 'utf8');
    return reply
      .type('text/html')
      .send(await vite.transformIndexHtml(request.url, html));
  });
  server.addHook('onClose', async () => {
    await vite.close();
  });
}

export async function startServer({
  port,
  networkInterface,
  dev,
  onFleetError,
}: ServerOptions): Promise<FastifyInstance> {
  openDatabase();
  // Read once before any page connects, so a database this version can't
  // read stops the start with SQLite's words. A throw on a page's connect
  // only drops its socket, silently
  getState();
  const hueBridge = readHueBridgeFile();
  if (hueBridge !== undefined) {
    // A listing changes no light, so the pages are sent the state alone
    watchHueBridge(hueBridge, () => {
      broadcastState(getState());
    });
  }
  const server = Fastify({ logger: false });
  await (dev ? serveDevClient(server) : serveBuiltClient(server));
  await server.register(fastifyWebsocket);
  server.get(SOCKET_PATH, { websocket: true }, (socket) => {
    clients.add(socket);
    send(socket, { type: 'state', state: getState() });
    socket.on('message', (data, isBinary) => {
      handleMessage(socket, isBinary ? undefined : parseJson(readText(data)));
    });
    socket.on('close', () => {
      clients.delete(socket);
    });
  });
  if (networkInterface !== undefined) {
    rvlEnabled = true;
    startFleetAndSetup({
      server,
      networkInterface,
      onFleetError,
      onBoardsChange: storeFleetBoards,
    });
  }
  refreshLights(getState());
  await server.listen({ port, host: '0.0.0.0' });
  return server;
}
