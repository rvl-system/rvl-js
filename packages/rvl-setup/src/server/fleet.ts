import {
  configureNode,
  getDeviceId,
  getNetworkInterface,
  getNodes,
  identifyNode,
  init,
  isConnected,
  type NodeStatus,
  on,
} from 'rvl-node';

import {
  type Board,
  type ConfigureMessage,
  type Fleet,
} from '../common/messages.ts';

const LISTING_PERIOD = 5000;
const MISSES_BEFORE_DROP = 3;

type FleetOptions = {
  networkInterface: string;
  onChange: (what: 'fleet' | 'boards') => void;
  onError: (error: Error) => void;
};

type RosterEntry = { status: NodeStatus; misses: number };

const roster = new Map<number, RosterEntry>();
let notifyChange: FleetOptions['onChange'] = () => undefined;
let listingTimer: ReturnType<typeof setInterval> | undefined;

export function startFleet({
  networkInterface,
  onChange,
  onError,
}: FleetOptions): void {
  notifyChange = onChange;
  on('connected', () => {
    notifyChange('fleet');
    startListing();
  });
  on('disconnected', () => {
    stopListing();
    notifyChange('fleet');
  });
  on('deviceIdChanged', () => {
    notifyChange('fleet');
  });
  on('error', onError);
  init({ networkInterface });
}

export function getFleet(): Fleet {
  const networkInterface = getNetworkInterface();
  const deviceId = getDeviceId();
  return isConnected() && deviceId !== undefined
    ? { interface: networkInterface, connected: true, deviceId }
    : { interface: networkInterface, connected: false };
}

export function getBoards(): Board[] {
  return [...roster.values()]
    .map(({ status, misses }) => ({ ...status, answering: misses === 0 }))
    .sort((a, b) => a.deviceId - b.deviceId);
}

export async function identifyBoard(deviceId: number): Promise<Board> {
  return mergeBoard(await identifyNode(deviceId));
}

export async function configureBoard({
  deviceId,
  property,
  value,
}: ConfigureMessage): Promise<Board> {
  if (property === 'nickname') {
    refuseNicknameOfAnotherBoard(deviceId, value);
  }
  return mergeBoard(await configureNode(deviceId, property, value));
}

// An empty nickname is none, which any number of boards can have
function refuseNicknameOfAnotherBoard(
  deviceId: number,
  nickname: string
): void {
  if (nickname === '') {
    return;
  }
  for (const { status } of roster.values()) {
    if (status.deviceId !== deviceId && status.nickname === nickname) {
      throw new Error(
        `Board ${status.deviceId} is already named "${nickname}"`
      );
    }
  }
}

function mergeBoard(status: NodeStatus): Board {
  roster.set(status.deviceId, { status, misses: 0 });
  notifyChange('boards');
  return { ...status, answering: true };
}

function startListing(): void {
  if (listingTimer !== undefined || !isConnected()) {
    return;
  }
  void listBoards();
  listingTimer = setInterval(() => {
    void listBoards();
  }, LISTING_PERIOD);
}

function stopListing(): void {
  if (listingTimer !== undefined) {
    clearInterval(listingTimer);
    listingTimer = undefined;
  }
}

async function listBoards(): Promise<void> {
  let statuses: NodeStatus[];
  try {
    statuses = await getNodes();
  } catch (error) {
    console.warn('Listing the boards failed:', error);
    return;
  }
  const answered = new Set<number>();
  for (const status of statuses) {
    answered.add(status.deviceId);
    roster.set(status.deviceId, { status, misses: 0 });
  }
  for (const [deviceId, entry] of roster) {
    if (answered.has(deviceId)) {
      continue;
    }
    entry.misses += 1;
    if (entry.misses >= MISSES_BEFORE_DROP) {
      roster.delete(deviceId);
    }
  }
  notifyChange('boards');
}
