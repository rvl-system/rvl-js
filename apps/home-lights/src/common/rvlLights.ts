// The rules for RVL lights against the boards on the fleet. The page and the
// server both run them, so the banner, the drawer and a commit can't disagree

import { type Light } from './messages.ts';

// What the rules read of a board. One of Setup's boards fits as it is
export type FleetBoard = {
  hardwareId: string;
  channel: number;
  nickname: string;
};

// What the rules read of a light, stored or as a commit would leave it. A
// light's zone is no part of them, and a commit leaves it alone
type LightFields = Pick<Light, 'hardwareId' | 'channel' | 'name'>;

// The boards to add, by hardware ID, and the lights to delete, by ID
export type Picks = { addHardwareIds: string[]; deleteLightIds: number[] };

export type Commit = {
  deleted: Light[];
  // As they will be
  updated: Light[];
  added: LightFields[];
  // The lights the commit would leave
  result: LightFields[];
};

type SharedChannel = { channel: number; names: string[] };

const NAME_LIST = new Intl.ListFormat('en', { type: 'conjunction' });

// A board with no nickname gives its light an empty name
export function formatLightName(name: string): string {
  return name === '' ? 'unnamed' : name;
}

function findBoard(
  boards: FleetBoard[],
  hardwareId: string
): FleetBoard | undefined {
  return boards.find((board) => board.hardwareId === hardwareId);
}

export function isInLine(light: LightFields, board: FleetBoard): boolean {
  return light.channel === board.channel && light.name === board.nickname;
}

export function listMissingLights<L extends LightFields>(
  lights: L[],
  boards: FleetBoard[]
): L[] {
  return lights.filter(
    (light) => findBoard(boards, light.hardwareId) === undefined
  );
}

// The channels that more than one board claims, lowest first. A light's
// stored channel is its board's claim and so is a listed board's own, so a
// missing light still holds its channel
export function listSharedChannels(
  lights: LightFields[],
  boards: FleetBoard[]
): SharedChannel[] {
  // By channel, each claiming board's name under its hardware ID
  const claims = new Map<number, Map<string, string>>();
  function claimChannel(
    channel: number,
    hardwareId: string,
    name: string
  ): void {
    const claimants = claims.get(channel) ?? new Map<string, string>();
    claimants.set(hardwareId, name);
    claims.set(channel, claimants);
  }
  for (const board of boards) {
    claimChannel(board.channel, board.hardwareId, board.nickname);
  }
  // After the boards, so a light on its board's channel goes by its own name
  for (const light of lights) {
    claimChannel(light.channel, light.hardwareId, light.name);
  }
  return [...claims]
    .filter(([, claimants]) => claimants.size > 1)
    .sort(([a], [b]) => a - b)
    .map(([channel, claimants]) => ({
      channel,
      names: [...claimants.values()].map(formatLightName),
    }));
}

export function describeSharedChannel({
  channel,
  names,
}: SharedChannel): string {
  return `Channel ${channel}: ${NAME_LIST.format(names)}`;
}

// The one rule: the error banner shows when the stored lights have a problem,
// and a commit is valid when the lights it would leave have none. A light
// that is only missing is no problem, and neither is a board that hasn't
// been added
export function hasProblem(
  lights: LightFields[],
  boards: FleetBoard[]
): boolean {
  return (
    listSharedChannels(lights, boards).length > 0 ||
    lights.some((light) => {
      const board = findBoard(boards, light.hardwareId);
      return board !== undefined && !isInLine(light, board);
    })
  );
}

// A commit deletes the picked lights, brings every light whose board is
// listed in line with it, which no pick can leave out, and adds the picked
// boards. A pick whose result already holds is skipped: a delete of a light
// already gone, and an add of a board that is a light. So is an add of a
// board that isn't listed, which has no channel or name to store
export function planCommit(
  lights: Light[],
  boards: FleetBoard[],
  { addHardwareIds, deleteLightIds }: Picks
): Commit {
  const deleted = lights.filter((light) => deleteLightIds.includes(light.id));
  const kept = lights.filter((light) => !deleteLightIds.includes(light.id));
  const brought = kept.map((light) => {
    const board = findBoard(boards, light.hardwareId);
    return board === undefined || isInLine(light, board)
      ? light
      : { ...light, channel: board.channel, name: board.nickname };
  });
  const added = boards
    .filter(
      (board) =>
        addHardwareIds.includes(board.hardwareId) &&
        !kept.some((light) => light.hardwareId === board.hardwareId)
    )
    .map(({ hardwareId, channel, nickname }) => ({
      hardwareId,
      channel,
      name: nickname,
    }));
  return {
    deleted,
    updated: brought.filter((light, index) => light !== kept[index]),
    added,
    result: [...brought, ...added],
  };
}
