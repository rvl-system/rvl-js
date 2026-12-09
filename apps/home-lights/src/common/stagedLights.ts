// The staging rules every kind of light shares. A light is known by its
// device's hardware ID, and keeps the device's name and address as of the
// last commit: a board's channel, or the bridge's ID for a bulb's light. The
// page and the server both run them, so a banner, a drawer and a commit can't
// disagree

// A device as its vendor lists it, or a light as stored or as a commit would
// leave it
export type Device<Address> = {
  hardwareId: string;
  name: string;
  address: Address;
};

export type StagedLight<Address> = Device<Address> & { id: number };

// The devices to add, by hardware ID, and the lights to delete, by ID
export type Picks = { addHardwareIds: string[]; deleteLightIds: number[] };

export type Commit<Address> = {
  deleted: StagedLight<Address>[];
  // As they will be
  updated: StagedLight<Address>[];
  added: Device<Address>[];
  // The lights the commit would leave
  result: Device<Address>[];
};

// A device with no name gives its light an empty one
export function formatLightName(name: string): string {
  return name === '' ? 'unnamed' : name;
}

export function findDevice<Address>(
  devices: Device<Address>[],
  hardwareId: string
): Device<Address> | undefined {
  return devices.find((device) => device.hardwareId === hardwareId);
}

export function isInLine<Address>(
  light: Device<Address>,
  device: Device<Address>
): boolean {
  return light.address === device.address && light.name === device.name;
}

export function listMissingLights<Address, Light extends Device<Address>>(
  lights: Light[],
  devices: Device<Address>[]
): Light[] {
  return lights.filter(
    (light) => findDevice(devices, light.hardwareId) === undefined
  );
}

// A light whose device is listed with another name or address, which the
// error banner shows and every commit brings in line
export function hasLightOutOfLine<Address>(
  lights: Device<Address>[],
  devices: Device<Address>[]
): boolean {
  return lights.some((light) => {
    const device = findDevice(devices, light.hardwareId);
    return device !== undefined && !isInLine(light, device);
  });
}

// A commit deletes the picked lights, brings every light whose device is
// listed in line with it, which no pick can leave out, and adds the picked
// devices. A pick whose result already holds is skipped: a delete of a light
// already gone, and an add of a device that is a light. So is an add of a
// device that isn't listed, which has no name or address to store
export function planCommit<Address>(
  lights: StagedLight<Address>[],
  devices: Device<Address>[],
  { addHardwareIds, deleteLightIds }: Picks
): Commit<Address> {
  const deleted = lights.filter((light) => deleteLightIds.includes(light.id));
  const kept = lights.filter((light) => !deleteLightIds.includes(light.id));
  const brought = kept.map((light) => {
    const device = findDevice(devices, light.hardwareId);
    return device === undefined || isInLine(light, device)
      ? light
      : { ...light, name: device.name, address: device.address };
  });
  const added = devices
    .filter(
      (device) =>
        addHardwareIds.includes(device.hardwareId) &&
        !kept.some((light) => light.hardwareId === device.hardwareId)
    )
    .map(({ hardwareId, name, address }) => ({ hardwareId, name, address }));
  return {
    deleted,
    updated: brought.filter((light, index) => light !== kept[index]),
    added,
    result: [...brought, ...added],
  };
}
