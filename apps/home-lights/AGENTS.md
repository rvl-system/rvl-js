# Working in Home Lights

Guidance for anyone, human or agent, changing this app. The repo's
AGENTS.md holds here too.

## Where code goes

- A folder holds more than one file, or soon will. Folders are made with
  judgment, for an area of the code with a reason to stand apart, so the
  database is `server/database.ts` and not a folder around it.
- A vendor's name belongs inside the vendor's own code, which implements a
  shape the rest of the app shares. The server and the page draw that line
  differently.
- Outside a vendor's own code, a light is named by its kind, `strip`, `bulb`
  or `outlet`, as in `StripLight`.

### The server

- The top of `server/` is the core: `bin.ts`, the socket and its requests in
  `server.ts`, the database in `database.ts`, a file per table for its reads
  and writes, and the pattern checks.
- `server/devices/` is the one place that talks to the lights. `refresh.ts`
  works out each light's pattern and hands each vendor its own lights.
- A vendor's code is a whole implementation of one shape across several
  files, so each vendor gets a folder in `devices/`, and its words stay
  inside it, with no prefix where the folder already says it. The folder is
  the app's glue around a client that knows nothing of the app:
  `devices/rvl/` around rvl-setup, and `devices/hue/` around
  `devices/hue/bridge/`.
- Each vendor's `index.ts` exports the same names: `startVendor`,
  `getVendorState`, `commitVendorLights` and `refreshVendorLights`. The core
  imports them by name and adds the vendor at the import, as in
  `import { refreshVendorLights as refreshHueLights }`. Never as a namespace,
  which turns off lint's check of unused exports for the whole entry. It is a
  convention and not a TypeScript interface, since the vendors start too
  differently for one to pay.
- Only the core writes the database. A vendor works out its commit and hands
  it to `saveLightsCommit` in `lights.ts`.

### The page

- Code is grouped by tab, a folder each: `zones/`, `patterns/`, `lights/`
  and `settings/`. What several tabs use goes in `shared/`. The frame, and
  what it shows on every tab, stays at the top of `client/`, as does a tab of
  one file, `RvlSetupTab.tsx`.
- A vendor's code goes in a file with the vendor's name in it, beside the
  generic piece it implements, in that piece's folder:
  `settings/UpdateHueLightsDrawer.tsx` beside
  `settings/UpdateLightsDrawer.tsx`. No folder per vendor.

### The shared code

- `common/` is flat, read by the page and the server. A vendor's file there
  carries the vendor in its name, as `hueLights.ts` does.
- A vendor's requests and its part of the state carry its name on the wire,
  as `reconcileHueLights` and `hueBridge` do.

### Why the server and the page differ

On the server a vendor is one concern's whole implementation, so a folder
keeps it together. In the page a vendor is a few pieces spread across tabs,
and keeping a tab's code in one place matters more, so the vendor's name in
each file's name is what marks it.
