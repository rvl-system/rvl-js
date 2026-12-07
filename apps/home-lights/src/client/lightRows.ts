import { type Light } from '../common/messages.ts';
import { type FleetBoard, isInLine, type Picks } from '../common/rvlLights.ts';

// A row of the "Update Lights" drawer. The name and channel are the light's
// as stored, or the board's when it hasn't been added
export type LightRow = { hardwareId: string; name: string; channel: number } & (
  | { kind: 'matching' }
  // The board has what the commit will store
  | { kind: 'changing'; board: FleetBoard }
  | { kind: 'missing'; lightId: number }
  | { kind: 'unadded' }
);

// By name as Setup lists its boards, with the unnamed ones last
function compareRows(a: LightRow, b: LightRow): number {
  if ((a.name === '') !== (b.name === '')) {
    return a.name === '' ? 1 : -1;
  }
  return (
    a.name.localeCompare(b.name, undefined, { numeric: true }) ||
    a.hardwareId.localeCompare(b.hardwareId)
  );
}

function buildLightRow(light: Light, boards: FleetBoard[]): LightRow {
  const { hardwareId, name, channel } = light;
  const board = boards.find((candidate) => candidate.hardwareId === hardwareId);
  if (board === undefined) {
    return { hardwareId, name, channel, kind: 'missing', lightId: light.id };
  }
  return isInLine(light, board)
    ? { hardwareId, name, channel, kind: 'matching' }
    : { hardwareId, name, channel, kind: 'changing', board };
}

export function listRows(lights: Light[], boards: FleetBoard[]): LightRow[] {
  const unadded = boards
    .filter(
      (board) => !lights.some((light) => light.hardwareId === board.hardwareId)
    )
    .map(({ hardwareId, nickname, channel }): LightRow => ({
      hardwareId,
      name: nickname,
      channel,
      kind: 'unadded',
    }));
  return [
    ...lights.map((light) => buildLightRow(light, boards)),
    ...unadded,
  ].sort(compareRows);
}

// A pick is dropped when its row no longer offers it, so nothing is committed
// that the drawer doesn't show. The same picks come back when none is dropped
export function keepOfferedPicks(picks: Picks, rows: LightRow[]): Picks {
  const addHardwareIds = picks.addHardwareIds.filter((hardwareId) =>
    rows.some((row) => row.kind === 'unadded' && row.hardwareId === hardwareId)
  );
  const deleteLightIds = picks.deleteLightIds.filter((lightId) =>
    rows.some((row) => row.kind === 'missing' && row.lightId === lightId)
  );
  return addHardwareIds.length === picks.addHardwareIds.length &&
    deleteLightIds.length === picks.deleteLightIds.length
    ? picks
    : { addHardwareIds, deleteLightIds };
}
