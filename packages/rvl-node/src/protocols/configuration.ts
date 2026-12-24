import { AppendBuffer } from '../buffer.ts';
import {
  COLOR_ORDERS,
  DIRECTIONS,
  EVERY_DEVICE_ID,
  NICKNAME_LENGTH,
  NUM_DEVICE_IDS,
  PROPERTIES,
  PROPERTY_RANGES,
  RVLI_PACKET_TYPE_CONFIGURE,
  RVLI_PACKET_TYPE_IDENTIFY,
  RVLI_PACKET_TYPE_QUERY,
  RVLI_PORT,
} from '../config.ts';
import { send } from '../transport.ts';
import type { NodeConfiguration, NodeStatus } from '../types.ts';
import { getDeviceId, isConnected } from './identity.ts';
import { writeInfrastructureHeader } from './infrastructure.ts';

// A listing collects for this long, asking twice in case the first query or a
// reply is lost
const QUERY_WINDOW = 1000;
const QUERY_RESEND_DELAY = 250;
// A targeted request waits this long for the node's status, then asks once
// more before giving up: a broadcast is lost a few percent of the time on each
// leg, and a request repeated is the same request
const REPLY_TIMEOUT = 1000;
const ATTEMPTS = 2;

// Whoever is waiting for a status, and which statuses it is waiting for: a
// listing takes every one, and a request takes its node's, matched on the
// value it asked for where there is one, since another request to the same
// node can be in flight at the same time
type Waiter = {
  accepts: (status: NodeStatus) => boolean;
  onStatus: (status: NodeStatus) => void;
};
const waiters = new Set<Waiter>();

export function handleStatus(status: NodeStatus): void {
  for (const waiter of waiters) {
    if (waiter.accepts(status)) {
      waiter.onStatus(status);
    }
  }
}

// A board drops a packet from a source of 255, so this node's ID is what makes
// it a sender
function assertConnected(): number {
  const ownId = getDeviceId();
  if (ownId === undefined || !isConnected()) {
    throw new Error(
      'Not connected to the fleet yet. Wait for the connected event'
    );
  }
  return ownId;
}

function checkDeviceId(deviceId: number): void {
  if (
    !Number.isInteger(deviceId) ||
    deviceId < 0 ||
    deviceId >= NUM_DEVICE_IDS
  ) {
    throw new Error(
      `Device ID must be an integer between 0 and ${NUM_DEVICE_IDS - 1}`
    );
  }
}

function expectNumber(
  property: keyof typeof PROPERTY_RANGES,
  value: number | string
): number {
  const { min, max } = PROPERTY_RANGES[property];
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new Error(
      `${property} must be an integer between ${min} and ${max}, got ${value}`
    );
  }
  return value;
}

// The value's place in wire order, which is what the wire carries
function expectIndex(
  property: keyof NodeConfiguration,
  options: readonly string[],
  value: number | string
): number {
  const index = options.findIndex((option) => option === value);
  if (index < 0) {
    throw new Error(
      `${property} must be one of ${options.join(', ')}, got ${value}`
    );
  }
  return index;
}

function appendPropertyValue(
  packet: AppendBuffer,
  property: keyof NodeConfiguration,
  value: number | string
): void {
  switch (property) {
    case 'channel':
    case 'brightness':
    case 'statusLedBrightness':
    case 'pixelOffset':
      packet.append8(expectNumber(property, value));
      break;
    case 'pixelCount':
    case 'currentLimit':
      packet.append16(expectNumber(property, value));
      break;
    case 'colorOrder':
      packet.append8(expectIndex(property, COLOR_ORDERS, value));
      break;
    case 'direction':
      packet.append8(expectIndex(property, DIRECTIONS, value));
      break;
    case 'nickname': {
      if (
        typeof value !== 'string' ||
        value.length > NICKNAME_LENGTH ||
        !/^[\x20-\x7e]*$/.test(value)
      ) {
        throw new Error(
          `nickname must be up to ${NICKNAME_LENGTH} printable ASCII ` +
            `characters, got ${JSON.stringify(value)}`
        );
      }
      packet.appendString(value);
      for (let i = value.length; i < NICKNAME_LENGTH; i++) {
        packet.append8(0);
      }
      break;
    }
    default:
      throw new Error(`Unknown property ${String(property)}`);
  }
}

function buildRequest(packetType: number, destination: number): AppendBuffer {
  const packet = new AppendBuffer();
  writeInfrastructureHeader(packet, assertConnected(), packetType, destination);
  return packet;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForStatus(
  accepts: (status: NodeStatus) => boolean,
  timeout: number
): Promise<NodeStatus | undefined> {
  return new Promise((resolve) => {
    const waiter: Waiter = {
      accepts,
      onStatus: (status) => {
        clearTimeout(timer);
        waiters.delete(waiter);
        resolve(status);
      },
    };
    const timer = setTimeout(() => {
      waiters.delete(waiter);
      resolve(undefined);
    }, timeout);
    waiters.add(waiter);
  });
}

async function requestStatus(
  packet: AppendBuffer,
  accepts: (status: NodeStatus) => boolean
): Promise<NodeStatus> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    void send(packet, RVLI_PORT);
    const status = await waitForStatus(accepts, REPLY_TIMEOUT);
    if (status) {
      return status;
    }
  }
  throw new Error('The board did not answer');
}

type Request = () => Promise<NodeStatus>;

type Slot = {
  held: Request | undefined;
  settled: PromiseWithResolvers<NodeStatus>;
};

const slots = new Map<string, Slot>();

// A request is sent again a second after a lost reply. One in flight per slot
// keeps that resend from landing after a newer value
function sendOrHoldRequest(key: string, request: Request): Promise<NodeStatus> {
  const slot = slots.get(key);
  if (slot !== undefined) {
    slot.held = request;
    return slot.settled.promise;
  }
  const opened: Slot = { held: undefined, settled: Promise.withResolvers() };
  slots.set(key, opened);
  void sendUntilNoneHeld(key, opened, request);
  return opened.settled.promise;
}

async function sendUntilNoneHeld(
  key: string,
  slot: Slot,
  first: Request
): Promise<void> {
  let last: Promise<NodeStatus>;
  let current: Request | undefined = first;
  do {
    last = current();
    await Promise.allSettled([last]);
    current = slot.held;
    slot.held = undefined;
  } while (current !== undefined);
  slots.delete(key);
  slot.settled.resolve(last);
}

async function collectStatuses(query: AppendBuffer): Promise<NodeStatus[]> {
  const statuses = new Map<number, NodeStatus>();
  const waiter: Waiter = {
    accepts: () => true,
    onStatus: (status) => {
      statuses.set(status.deviceId, status);
    },
  };
  waiters.add(waiter);
  try {
    void send(query, RVLI_PORT);
    await delay(QUERY_RESEND_DELAY);
    void send(query, RVLI_PORT);
    await delay(QUERY_WINDOW - QUERY_RESEND_DELAY);
  } finally {
    waiters.delete(waiter);
  }
  return [...statuses.values()].sort((a, b) => a.deviceId - b.deviceId);
}

// Asks every board to report itself, and resolves a second later with those
// that did, by device ID
export function getNodes(): Promise<NodeStatus[]> {
  return collectStatuses(buildRequest(RVLI_PACKET_TYPE_QUERY, EVERY_DEVICE_ID));
}

// Sets one property on one board, and resolves with the board's status once
// it has applied it: the status that carries the value, or, for a property
// the board doesn't honor, its first status, which shows the property
// unchanged. A call made while another for the same board and property is in
// flight is held until that one settles. A newer call replaces a held one,
// and all of them settle as the last one sent does
export function configureNode<P extends keyof NodeConfiguration>(
  deviceId: number,
  property: P,
  value: NodeConfiguration[P]
): Promise<NodeStatus> {
  checkDeviceId(deviceId);
  // Encoded first, so a bad value throws before the connection is looked at
  const valueBytes = new AppendBuffer();
  appendPropertyValue(valueBytes, property, value);
  assertConnected();
  // Built when it goes out, so a held request is sent as whoever this node
  // is by then, and rejects if the node has left the fleet
  return sendOrHoldRequest(`${deviceId}:${property}`, async () => {
    const packet = buildRequest(RVLI_PACKET_TYPE_CONFIGURE, deviceId);
    packet.append8(PROPERTIES.indexOf(property));
    packet.appendBytes(valueBytes.toBuffer());
    return requestStatus(
      packet,
      (status) =>
        status.deviceId === deviceId &&
        (!status.capabilities[property] || status[property] === value)
    );
  });
}

// Flashes a board, strip and status LED, and resolves with its status
export function identifyNode(deviceId: number): Promise<NodeStatus> {
  checkDeviceId(deviceId);
  return requestStatus(
    buildRequest(RVLI_PACKET_TYPE_IDENTIFY, deviceId),
    (status) => status.deviceId === deviceId
  );
}
