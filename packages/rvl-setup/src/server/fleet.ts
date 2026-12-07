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

// By hardware ID, so a board whose device ID changes stays one board
const roster = new Map<string, RosterEntry>();
let notifyChange: FleetOptions['onChange'] = () => undefined;
let listingTimer: ReturnType<typeof setInterval> | undefined;
let listed = false;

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
    ? { interface: networkInterface, listed, connected: true, deviceId }
    : { interface: networkInterface, listed, connected: false };
}

// By nickname, which is how a board is told apart on the page, with the
// unnamed ones last. The hardware ID settles the rest, so no tile moves when a
// device ID changes
function compareBoards(a: Board, b: Board): number {
  if ((a.nickname === '') !== (b.nickname === '')) {
    return a.nickname === '' ? 1 : -1;
  }
  return (
    a.nickname.localeCompare(b.nickname, undefined, { numeric: true }) ||
    a.hardwareId.localeCompare(b.hardwareId)
  );
}

export function getBoards(): Board[] {
  return [...roster.values()]
    .map(({ status, misses }) => ({ ...status, answering: misses === 0 }))
    .sort(compareBoards);
}

// A request names a board by its hardware ID, and the wire addresses it by the
// device ID it has now. Throws to refuse a board that has left the roster
function resolveDeviceId(hardwareId: string): number {
  const entry = roster.get(hardwareId);
  if (entry === undefined) {
    throw new Error('That board is no longer listed');
  }
  return entry.status.deviceId;
}

export async function identifyBoard(hardwareId: string): Promise<Board> {
  return mergeBoard(await identifyNode(resolveDeviceId(hardwareId)));
}

export async function configureBoard({
  hardwareId,
  property,
  value,
}: ConfigureMessage): Promise<Board> {
  const deviceId = resolveDeviceId(hardwareId);
  if (property === 'nickname') {
    refuseNicknameOfAnotherBoard(hardwareId, value);
  }
  return mergeBoard(await configureNode(deviceId, property, value));
}

// An empty nickname is none, which any number of boards can have
function refuseNicknameOfAnotherBoard(
  hardwareId: string,
  nickname: string
): void {
  if (nickname === '') {
    return;
  }
  for (const [otherHardwareId, { status }] of roster) {
    if (otherHardwareId !== hardwareId && status.nickname === nickname) {
      throw new Error(`Another board is already named "${nickname}"`);
    }
  }
}

// A device ID belongs to one board at a time, so an entry that another board
// left behind under this one is stale
function storeStatus(status: NodeStatus): void {
  for (const [hardwareId, entry] of roster) {
    if (
      entry.status.deviceId === status.deviceId &&
      hardwareId !== status.hardwareId
    ) {
      roster.delete(hardwareId);
    }
  }
  roster.set(status.hardwareId, { status, misses: 0 });
}

function mergeBoard(status: NodeStatus): Board {
  storeStatus(status);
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
  const answered = new Set<string>();
  for (const status of statuses) {
    answered.add(status.hardwareId);
    storeStatus(status);
  }
  for (const [hardwareId, entry] of roster) {
    if (answered.has(hardwareId)) {
      continue;
    }
    entry.misses += 1;
    if (entry.misses >= MISSES_BEFORE_DROP) {
      roster.delete(hardwareId);
    }
  }
  notifyChange('boards');
  if (!listed) {
    // After the boards, so no page holds a listed fleet and an empty roster
    listed = true;
    notifyChange('fleet');
  }
}
