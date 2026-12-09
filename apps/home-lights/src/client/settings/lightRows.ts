import {
  type Device,
  findDevice,
  isInLine,
  type Picks,
  type StagedLight,
} from '../../common/stagedLights.ts';

// A row of an "Update Lights" drawer. The name and address are the light's as
// stored, or the device's when it hasn't been added
export type LightRow<Address> = Device<Address> &
  (
    | { state: 'matching' }
    // The device has what the commit will store
    | { state: 'changing'; device: Device<Address> }
    | { state: 'missing'; lightId: number }
    | { state: 'unadded' }
  );

// By name, with the unnamed ones last
function compareRows<Address>(
  a: LightRow<Address>,
  b: LightRow<Address>
): number {
  if ((a.name === '') !== (b.name === '')) {
    return a.name === '' ? 1 : -1;
  }
  return (
    a.name.localeCompare(b.name, undefined, { numeric: true }) ||
    a.hardwareId.localeCompare(b.hardwareId)
  );
}

function buildLightRow<Address>(
  light: StagedLight<Address>,
  devices: Device<Address>[]
): LightRow<Address> {
  const { hardwareId, name, address } = light;
  const device = findDevice(devices, hardwareId);
  if (device === undefined) {
    return { hardwareId, name, address, state: 'missing', lightId: light.id };
  }
  return isInLine(light, device)
    ? { hardwareId, name, address, state: 'matching' }
    : { hardwareId, name, address, state: 'changing', device };
}

export function listRows<Address>(
  lights: StagedLight<Address>[],
  devices: Device<Address>[]
): LightRow<Address>[] {
  const unadded = devices
    .filter(
      (device) =>
        !lights.some((light) => light.hardwareId === device.hardwareId)
    )
    .map(({ hardwareId, name, address }): LightRow<Address> => ({
      hardwareId,
      name,
      address,
      state: 'unadded',
    }));
  return [
    ...lights.map((light) => buildLightRow(light, devices)),
    ...unadded,
  ].sort(compareRows);
}

// A pick is dropped when its row no longer offers it, so nothing is committed
// that the drawer doesn't show. The same picks come back when none is dropped
export function keepOfferedPicks<Address>(
  picks: Picks,
  rows: LightRow<Address>[]
): Picks {
  const addHardwareIds = picks.addHardwareIds.filter((hardwareId) =>
    rows.some((row) => row.state === 'unadded' && row.hardwareId === hardwareId)
  );
  const deleteLightIds = picks.deleteLightIds.filter((lightId) =>
    rows.some((row) => row.state === 'missing' && row.lightId === lightId)
  );
  return addHardwareIds.length === picks.addHardwareIds.length &&
    deleteLightIds.length === picks.deleteLightIds.length
    ? picks
    : { addHardwareIds, deleteLightIds };
}
