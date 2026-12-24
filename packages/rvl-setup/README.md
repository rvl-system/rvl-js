# RVL Setup

The Setup panel for an [rvl](https://github.com/rvl-system/rvl) network, as a library that an RVL app includes. It lists every board that answers and sets each one's channel, brightness, pixel count, pixel offset, direction, current limit, color order, status LED brightness and nickname over the wire, through [RVL Node](../rvl-node). The boards store what they are given, so a setting made here survives a reboot.

It doesn't run by itself. An app's server starts it and an app's page shows it, as the [columns art piece](../../apps/columns-art-piece) does with Setup as a tab.

It is used from this checkout and is not published. The workspace links it from `packages/rvl-setup`, which isn't under `node_modules`, so Node runs its TypeScript directly, which it does for a checkout and refuses for a package under `node_modules`. RVL Node runs the same way.

## Requirements

- Node.js 26 or later.
- The host on the fleet's WiFi with the coordinator up. RVL Node needs an interface with an IPv4 address that isn't self-assigned, and a device ID from the coordinator before it can talk to the boards.
- No other RVL Node on the same machine. It binds UDP port 4979, and when another instance holds it the app is told through `onFleetError`.
- Boards and a coordinator flashed with firmware from the same change as the RVL Node in this repository, since the wire changes with them.

## Using it

An app depends on `rvl-setup` with the range `*` and uses its two entry points, one in its server and one in its page. The columns app's [server.ts](../../apps/columns-art-piece/src/server/server.ts) and [main.tsx](../../apps/columns-art-piece/src/client/main.tsx) are the full example.

### In the server

`rvl-setup/server` exports `startFleetAndSetup`. It starts RVL Node, so the app never calls RVL Node's `init` itself, and it adds the panel's WebSocket route, `/rvl-setup/ws`, to the app's Fastify server.

```ts
import fastifyWebsocket from '@fastify/websocket';
import Fastify from 'fastify';
import { startFleetAndSetup } from 'rvl-setup/server';

const server = Fastify();
await server.register(fastifyWebsocket);
startFleetAndSetup({
  server,
  networkInterface: 'wlan0',
  onFleetError: (error) => {
    console.error(error.message);
    process.exit(1);
  },
  onBoardsChange: (boards) => {
    // The app's own use of the boards
  },
});
await server.listen({ port: 4980, host: '0.0.0.0' });
```

- `@fastify/websocket` is registered before the call, and the server listens after it.
- `networkInterface` is the interface to join the fleet on, such as `wlan0`.
- `onFleetError` gets RVL Node's errors, such as its port being held by another instance.
- `onBoardsChange` gets every board after each listing and each board's answer.

### In the page

`rvl-setup/client` exports `connectToSetup`, `FleetStatus`, `SetupPanel` and `useFleetBoards`.

```tsx
import '@mantine/core/styles.css';

import { MantineProvider } from '@mantine/core';
import { createRoot } from 'react-dom/client';
import { connectToSetup, FleetStatus, SetupPanel } from 'rvl-setup/client';

connectToSetup();
createRoot(root).render(
  <MantineProvider>
    <FleetStatus />
    <SetupPanel />
  </MantineProvider>
);
```

- `connectToSetup()` is called once, before the first render. It opens the panel's socket to the server the page came from, and reconnects when the socket drops.
- `FleetStatus` and `SetupPanel` are Mantine components. They sit anywhere under the app's `MantineProvider` and take its theme, and the app loads Mantine's stylesheet.
- `useFleetBoards()` is a hook for an app's own use of the boards, beside the panel. It gives every board the server has listed, or `undefined` while the fleet can't be seen: while the page has no socket to the server, while the server is off the fleet, and before the server's first listing.

## The panel

`FleetStatus` shows whether the page is connected to the server and whether the server is on the fleet, with its device ID and interface. In `SetupPanel`, every board that has answered is a tile with its nickname, or _unnamed_, and an Identify button, which flashes that board's strip and status LED for eight seconds so you can tell which one it is: white, red, green, then blue, and the same four again. The server asks the boards to report themselves every five seconds while it is on the fleet. A board that misses a listing is marked as not answering, one that misses three is dropped, and either comes back when it answers again.

Tapping a tile opens the board's drawer. At its top are the board's current ID, which is its device ID and follows its network address, and its hardware ID, the board's factory MAC address, which nothing changes. No other part of the panel shows a board's device ID. Under them are the board's settings, which save as they change, with no save button:

- **Channel**, **Direction** and **Color order** are dropdowns and save on selection. Direction is Reverse for a strip whose pattern should start at the end away from the board, and its pixel count must then be exact. To find a strip's order, set it to RGB and press Identify: the three colors after each white come in the order to pick.
- **Brightness** and **Status LED brightness** are sliders. The board follows the slider as it moves, and the released value is the one it keeps.
- **Pixel count**, **Pixel offset**, **Current limit** and **Nickname** edit behind a pencil, in a dialog with Save and Cancel, since typing them would send a change per keystroke. The pixel count is 1 to 300, the size of the firmware's strip buffer. The pixel offset is 0 to 255, how many pixels into the pattern the strip starts. A reversed strip starts at the end away from the board. The current limit is the continuous rating, in mA, of what feeds the strip: its USB connector or cable, or its own supply. The board scales brightness down on any frame that would draw more, and a limit under about 1 mA per pixel leaves the strip black. Boards start at 1500. The nickname is up to 16 characters, and empty means none. No two boards that have answered lately can share a nickname, and the server refuses one another board has before anything is sent.

A setting the board doesn't honor is disabled with the reason: a board without a status LED has no brightness for it. Everything is disabled while the server is off the fleet. Each control shows a spinner while the board is answering, and an error when the change fails, such as "The board did not answer" or the server's refusal of a nickname another board has. The controls show what the board last reported, so a value the board clamped or ignored shows as the board applied it, and a change made from another page, or on a controller board's own screen, shows within a listing.

## Developing

The panel is developed inside an app. From the root of the repository:

```bash
npm run dev -w columns-art-piece
```

This runs the columns app with Vite inside its server: an edit to one of the panel's components lands in the app's Setup tab without a reload, and an edit to the server half restarts the app. The package's own scripts take `-w rvl-setup`: `npm test` for the Vitest suite, which drives the server half through its WebSocket with RVL Node mocked and the page's store through a fake socket, `npm run typecheck`, and `npm run lint`.

## License

GPL-3.0, see [LICENSE](../../LICENSE).
