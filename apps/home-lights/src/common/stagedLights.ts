// The staging rules every vendor's lights share. A light is known by its
// device's hardware ID, and keeps the device's name and address as of the
// last commit: a board's channel, or the bridge's ID for a device's light. The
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

// Each light and each device as its vendor's staging gave it, so whatever a
// vendor puts on them, as a light's kind, reaches whoever writes the commit
export type Commit<Light, Listed> = {
  deleted: Light[];
  // As they will be
  updated: Light[];
  added: Listed[];
  // The lights the commit would leave
  result: (Light | Listed)[];
};

const NAME_LIST = new Intl.ListFormat('en', { type: 'conjunction' });

// A device with no name gives its light an empty one
export function formatLightName(name: string): string {
  return name === '' ? 'unnamed' : name;
}

// The names in a sentence, where only the hardware ID tells unnamed ones apart
export function formatDeviceList(devices: Device<unknown>[]): string {
  return NAME_LIST.format(
    devices.map(({ name, hardwareId }) =>
      name === '' ? `unnamed (${hardwareId})` : name
    )
  );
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

// The lights whose device is listed with another name or address, which every
// commit brings in line. One problem in words, or none
export function describeLightsOutOfLine<Address>(
  vendor: string,
  lights: Device<Address>[],
  devices: Device<Address>[]
): string[] {
  const outOfLine = lights.filter((light) => {
    const device = findDevice(devices, light.hardwareId);
    return device !== undefined && !isInLine(light, device);
  });
  return outOfLine.length === 0
    ? []
    : [
        `Out of date: ${formatDeviceList(outOfLine)}. Use Update Lights under ${vendor}.`,
      ];
}

// A commit deletes the picked lights, brings every light whose device is
// listed in line with it, which no pick can leave out, and adds the picked
// devices. A pick whose result already holds is skipped: a delete of a light
// already gone, and an add of a device that is a light. So is an add of a
// device that isn't listed, which has no name or address to store
export function planCommit<
  Address,
  Light extends StagedLight<Address>,
  Listed extends Device<Address>,
>(
  lights: Light[],
  devices: Listed[],
  { addHardwareIds, deleteLightIds }: Picks
): Commit<Light, Listed> {
  const deleted = lights.filter((light) => deleteLightIds.includes(light.id));
  const kept = lights.filter((light) => !deleteLightIds.includes(light.id));
  const brought = kept.map((light) => {
    const device = findDevice(devices, light.hardwareId);
    return device === undefined || isInLine(light, device)
      ? light
      : { ...light, name: device.name, address: device.address };
  });
  const added = devices.filter(
    (device) =>
      addHardwareIds.includes(device.hardwareId) &&
      !kept.some((light) => light.hardwareId === device.hardwareId)
  );
  return {
    deleted,
    updated: brought.filter((light, index) => light !== kept[index]),
    added,
    result: [...brought, ...added],
  };
}
