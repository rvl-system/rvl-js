// What the app reads of the bridge's three listings. Each object takes the
// properties it doesn't name, since the bridge sends many more

import { Type } from 'typebox';

const ReferenceSchema = Type.Object({ rid: Type.String() });

// A light that can dim has `dimming`, and one that can only switch, as a plug,
// has none
export const LightListingSchema = Type.Object({
  data: Type.Array(
    Type.Object({
      id: Type.String(),
      owner: ReferenceSchema,
      dimming: Type.Optional(Type.Unknown()),
    })
  ),
});

// A light's own name is deprecated in v2, for its device's
export const DeviceListingSchema = Type.Object({
  data: Type.Array(
    Type.Object({
      id: Type.String(),
      metadata: Type.Object({ name: Type.String() }),
    })
  ),
});

export const ConnectivityListingSchema = Type.Object({
  data: Type.Array(
    Type.Object({
      owner: ReferenceSchema,
      mac_address: Type.Optional(Type.String()),
    })
  ),
});
