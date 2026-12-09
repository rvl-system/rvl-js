import { Compile } from 'typebox/compile';

import { type Bridge, createBridgeReader } from './bridgeRequest.ts';
import {
  ConnectivityListingSchema,
  DeviceListingSchema,
  LightListingSchema,
} from './schemas.ts';

const LISTING_PERIOD = 5000;

// Known by its device's Zigbee MAC, which a new pairing doesn't change. Its
// light ID is the bridge's, which a request to it needs
type Bulb = { hardwareId: string; lightId: string; name: string };

type WatchOptions = {
  bridge: Bridge;
  // Called with the first listing, and with each that differs from the last
  onBulbsChange: (bulbs: Bulb[]) => void;
};

const lightListing = Compile(LightListingSchema);
const deviceListing = Compile(DeviceListingSchema);
const connectivityListing = Compile(ConnectivityListingSchema);

// A bulb is a light with something to dim, alone on its device. A plug has
// nothing to dim, and a device's several lights would share one MAC. In order
// of hardware ID, so two listings of the same bulbs are the same
async function listBulbs(
  read: (path: string) => Promise<unknown>
): Promise<Bulb[]> {
  // One after the other, on the one connection
  const lights = await read('/clip/v2/resource/light');
  const devices = await read('/clip/v2/resource/device');
  const connectivity = await read('/clip/v2/resource/zigbee_connectivity');
  if (
    !lightListing.Check(lights) ||
    !deviceListing.Check(devices) ||
    !connectivityListing.Check(connectivity)
  ) {
    throw new Error('It listed its lights in a shape the app does not know');
  }
  const bulbs: Bulb[] = [];
  for (const light of lights.data) {
    const deviceId = light.owner.rid;
    const device = devices.data.find(({ id }) => id === deviceId);
    const hardwareId = connectivity.data.find(
      ({ owner }) => owner.rid === deviceId
    )?.mac_address;
    const alone =
      lights.data.filter(({ owner }) => owner.rid === deviceId).length === 1;
    if (
      light.dimming !== undefined &&
      alone &&
      device !== undefined &&
      hardwareId !== undefined
    ) {
      bulbs.push({ hardwareId, lightId: light.id, name: device.metadata.name });
    }
  }
  return bulbs.sort((a, b) => a.hardwareId.localeCompare(b.hardwareId));
}

// Lists the bridge every 5 s, each listing 5 s after the last one ends. One
// that fails keeps the last, and is logged once until a listing works again
export function watchBridge({ bridge, onBulbsChange }: WatchOptions): void {
  const read = createBridgeReader(bridge);
  let last: string | undefined;
  let failing = false;
  async function listOnce(): Promise<void> {
    try {
      const bulbs = await listBulbs(read);
      if (failing) {
        failing = false;
        console.log(
          `The Philips Hue bridge at ${bridge.address} answers again`
        );
      }
      const listed = JSON.stringify(bulbs);
      if (listed !== last) {
        last = listed;
        onBulbsChange(bulbs);
      }
    } catch (error) {
      if (!failing) {
        failing = true;
        console.error(
          `Could not list the Philips Hue bridge at ${bridge.address}: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    }
    setTimeout(() => {
      void listOnce();
    }, LISTING_PERIOD);
  }
  void listOnce();
}
