import { notifications } from '@mantine/notifications';
import { getDefaultStore } from 'jotai';
import { connectToSetup } from 'rvl-setup/client';

import {
  type ClientRequest,
  type LightPattern,
  type ServerMessage,
  SOCKET_PATH,
  type Theme,
} from '../common/messages.ts';
import { type PatternDraft } from '../common/patterns.ts';
import { type Picks } from '../common/stagedLights.ts';
import { connectedAtom, stateAtom } from './state.ts';

const RETRY_DELAY = 250;

type Settlers = {
  succeed: () => void;
  // In the server's words when it answered, and in the request's otherwise
  fail: (serverError?: string) => void;
};

const store = getDefaultStore();
const pending = new Map<number, Settlers>();
let socket: WebSocket | undefined;
let nextRequestId = 1;
let setupConnected = false;

function settleRequest(
  message: Extract<ServerMessage, { type: 'result' }>
): void {
  const settlers = pending.get(message.requestId);
  if (settlers === undefined) {
    return;
  }
  pending.delete(message.requestId);
  if ('error' in message) {
    settlers.fail(message.error);
  } else {
    settlers.succeed();
  }
}

function failPending(): void {
  for (const settlers of pending.values()) {
    settlers.fail();
  }
  pending.clear();
}

// Once in the page's life: a state arrives after every request, and each
// call to Setup's connect opens another socket that retries by itself
function connectToSetupOnce(): void {
  if (!setupConnected) {
    setupConnected = true;
    connectToSetup();
  }
}

function applyMessage(message: ServerMessage): void {
  if (message.type === 'state') {
    store.set(stateAtom, message.state);
    if (message.state.rvlEnabled) {
      connectToSetupOnce();
    }
  } else {
    settleRequest(message);
  }
}

export function connect(): void {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const opening = new WebSocket(
    `${protocol}//${window.location.host}${SOCKET_PATH}`
  );
  socket = opening;
  opening.addEventListener('open', () => {
    store.set(connectedAtom, true);
  });
  opening.addEventListener('message', (event: MessageEvent<string>) => {
    applyMessage(JSON.parse(event.data) as ServerMessage);
  });
  opening.addEventListener('close', () => {
    store.set(connectedAtom, false);
    failPending();
    setTimeout(connect, RETRY_DELAY);
  });
}

// Never rejects, and resolves with whether the request was saved. One that
// fails shows a notification first
function sendRequest(
  message: ClientRequest,
  failure: string
): Promise<boolean> {
  return new Promise((resolve) => {
    const fail = (serverError?: string) => {
      // An error stays until it is dismissed, so it can be read
      notifications.show({
        color: 'red',
        message: serverError ?? failure,
        autoClose: false,
      });
      resolve(false);
    };
    if (socket?.readyState !== WebSocket.OPEN) {
      fail();
      return;
    }
    const requestId = nextRequestId;
    nextRequestId += 1;
    pending.set(requestId, {
      succeed: () => {
        resolve(true);
      },
      fail,
    });
    socket.send(JSON.stringify({ ...message, requestId }));
  });
}

export function setTheme(theme: Theme): Promise<boolean> {
  return sendRequest({ type: 'setTheme', theme }, 'Failed to set the theme');
}

export function rebootServer(): Promise<boolean> {
  return sendRequest({ type: 'rebootServer' }, 'Failed to reboot the server');
}

export function reconcileRvlLights(picks: Picks): Promise<boolean> {
  return sendRequest(
    { type: 'reconcileRvlLights', ...picks },
    'Failed to update the lights'
  );
}

export function reconcileHueLights(picks: Picks): Promise<boolean> {
  return sendRequest(
    { type: 'reconcileHueLights', ...picks },
    'Failed to update the lights'
  );
}

export function deleteLight(id: number): Promise<boolean> {
  return sendRequest({ type: 'deleteLight', id }, 'Failed to delete the light');
}

export function setLightZone(
  id: number,
  zoneId: number | null
): Promise<boolean> {
  return sendRequest(
    { type: 'setLightZone', id, zoneId },
    'Failed to save the light'
  );
}

export function createZone(name: string): Promise<boolean> {
  return sendRequest({ type: 'createZone', name }, 'Failed to create the zone');
}

export function renameZone(id: number, name: string): Promise<boolean> {
  return sendRequest(
    { type: 'renameZone', id, name },
    'Failed to save the zone'
  );
}

export function deleteZone(id: number): Promise<boolean> {
  return sendRequest({ type: 'deleteZone', id }, 'Failed to delete the zone');
}

export function setZonePower(id: number, power: boolean): Promise<boolean> {
  return sendRequest(
    { type: 'setZonePower', id, power },
    'Failed to set the zone power'
  );
}

export function createPattern(pattern: PatternDraft): Promise<boolean> {
  return sendRequest(
    { type: 'createPattern', pattern },
    'Failed to create the pattern'
  );
}

export function updatePattern(
  id: number,
  pattern: PatternDraft
): Promise<boolean> {
  return sendRequest(
    { type: 'updatePattern', id, pattern },
    'Failed to save the pattern'
  );
}

export function deletePattern(id: number): Promise<boolean> {
  return sendRequest(
    { type: 'deletePattern', id },
    'Failed to delete the pattern'
  );
}

export function createScene(
  zoneId: number,
  name: string,
  lightPatterns: LightPattern[]
): Promise<boolean> {
  return sendRequest(
    { type: 'createScene', zoneId, name, lightPatterns },
    'Failed to create the scene'
  );
}

export function updateScene(
  id: number,
  name: string,
  lightPatterns: LightPattern[]
): Promise<boolean> {
  return sendRequest(
    { type: 'updateScene', id, name, lightPatterns },
    'Failed to save the scene'
  );
}

export function deleteScene(id: number): Promise<boolean> {
  return sendRequest({ type: 'deleteScene', id }, 'Failed to delete the scene');
}

export function selectScene(id: number): Promise<boolean> {
  return sendRequest({ type: 'selectScene', id }, 'Failed to select the scene');
}
