// A stand-in for rvl-node in another package's tests, mocked in with
// vi.mock('rvl-node', () => import('rvl-node/testMock')). It sends nothing: the
// fleet moves only by the drivers below, and every call that asks a board or
// sends a scene is recorded with its promise, for the test to settle. The
// builders are the real ones

import { EventEmitter } from 'node:events';

import type { on as realOn } from './events.ts';
import type {
  setAnimationParameters as realSetAnimationParameters,
  setOff as realSetOff,
} from './protocols/animation.ts';
import type {
  configureNode as realConfigureNode,
  getNodes as realGetNodes,
  identifyNode as realIdentifyNode,
} from './protocols/configuration.ts';
import type {
  getDeviceId as realGetDeviceId,
  isConnected as realIsConnected,
} from './protocols/identity.ts';
import type { init as realInit } from './rvl.ts';
import type { getNetworkInterface as realGetNetworkInterface } from './transport.ts';

export {
  createColorCycleAnimation,
  createEmptyAnimation,
  createMovingAnimation,
  createPulsingAnimation,
  createRainbowAnimation,
  createSolidColorAnimation,
} from './parametric.ts';

type CallName =
  | 'getNodes'
  | 'configureNode'
  | 'identifyNode'
  | 'setAnimationParameters'
  | 'setOff';

export type MockCall = {
  name: CallName;
  args: unknown[];
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

const events = new EventEmitter();
const calls: MockCall[] = [];
let networkInterface = '';
let deviceId: number | undefined;
let connected = false;

function recordCall<Value>(name: CallName, args: unknown[]): Promise<Value> {
  return new Promise<Value>((resolve, reject) => {
    calls.push({
      name,
      args,
      resolve: resolve as (value: unknown) => void,
      reject,
    });
  });
}

export const init: typeof realInit = (options) => {
  networkInterface = options?.networkInterface ?? '';
};

export const on: typeof realOn = (
  event: string,
  listener: (error: Error) => void
) => {
  events.on(event, listener);
};

export const isConnected: typeof realIsConnected = () => connected;

export const getDeviceId: typeof realGetDeviceId = () => deviceId;

export const getNetworkInterface: typeof realGetNetworkInterface = () =>
  networkInterface;

export const getNodes: typeof realGetNodes = () => recordCall('getNodes', []);

export const configureNode: typeof realConfigureNode = (...args) =>
  recordCall('configureNode', args);

export const identifyNode: typeof realIdentifyNode = (...args) =>
  recordCall('identifyNode', args);

export const setAnimationParameters: typeof realSetAnimationParameters = (
  ...args
) => recordCall('setAnimationParameters', args);

export const setOff: typeof realSetOff = (...args) =>
  recordCall('setOff', args);

// The drivers: what the fleet does, and what was asked of it

export function joinFleet(joinedAs: number): void {
  deviceId = joinedAs;
  connected = true;
  events.emit('connected');
}

export function leaveFleet(): void {
  connected = false;
  deviceId = undefined;
  events.emit('disconnected');
}

export function changeDeviceId(changedTo: number): void {
  deviceId = changedTo;
  events.emit('deviceIdChanged');
}

export function raiseFleetError(error: Error): void {
  events.emit('error', error);
}

export function listCalls(name: CallName): MockCall[] {
  return calls.filter((call) => call.name === name);
}
