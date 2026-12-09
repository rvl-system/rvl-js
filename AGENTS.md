# Working in rvl-js

Guidance for anyone, human or agent, changing code here.

- The repo is an npm workspace with libraries under `packages/`, which
  other workspaces import, and apps under `apps/`, which run. npm only, and
  no task runner. The root's `lint`, `typecheck`, `test` and `build` run
  every workspace's, and an app's `start` and `dev` take `-w <app>`. The
  root's `format` runs Prettier over the whole repo in place, once from the
  root, since Prettier reads the root's `.gitignore` only from there.
- Every tool and tool plugin is a root dev dependency. A workspace declares
  its runtime and type dependencies, and depends on a library with the range
  `*`.
- Every other dependency takes a caret range. A pin or a tilde needs a
  specific reason, such as an incompatibility or a security vulnerability.
- Dependencies are kept at their latest major, with two exceptions:
  - TypeScript stays on 6 until typescript-eslint's range for it takes in 7.
    TypeScript 7.0 has no programmatic API, which the lint tools need.
  - `@types/node` stays at the major of the Node the workspace runs on, which
    the root's `engines` names, and not at its latest. Types ahead of the
    runtime let the compiler accept an API the runtime lacks.
- Everything runs its TypeScript source. Nothing is compiled but an app's
  page, by Vite, and rvl-node is private and not published.
- Lint is two passes: each workspace's own config, which spreads
  `eslint.config.common.mjs`, and the root pass for the monorepo rule, which
  needs `-c eslint.config.mjs`.
- A library's entry point exports only what another workspace imports. An
  export joins it in the change that adds its first importer.
- Import TypeBox's builder as `import { Type } from 'typebox'`. The default
  import, which its readme shows, puts the whole library in a page's bundle,
  about 18 KB gzipped against under 2 for the named one.
- A lint disable is temporary, inline, and gives a reason naming what ends
  it. Package rules only: never a config block, an option that exempts a
  workspace, or the root rule. A function waiting for its first importer stays
  out of the entry point and carries a disable of the package rule that
  fires on it, where it is defined.
