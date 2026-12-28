# Vite React starter

A standalone Vite 8 and React 19 console built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.6.0`. It has
theme and density controls and a server-paged resource list with synthetic,
empty and error fixtures.

- Preview: <https://noxfabricai.github.io/nf-ui/starter/>
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/vite-react-starter>
- Manifest: [template.json](template.json)

It is a separate project, outside the repository workspaces, so it installs the
published package instead of the one in this checkout.

## Requirements

Node.js 24 or newer and npm 11.

## Clean install

```sh
npm ci
```

## Develop

```sh
npm run dev
```

Vite serves the app at <http://localhost:5173>.

## Production build and preview

```sh
npm run build
npm run preview
```

`npm run build` type-checks with `tsc --noEmit` and then builds `dist/`. The
build uses `base: "./"`, so the same output also runs from a subfolder.

## Type check

```sh
npm run typecheck
```

## What it installs

| Package | Version | Why |
| --- | --- | --- |
| `@noxfabric/ui` | `0.6.0` | The components, styles and tokens |
| `react`, `react-dom` | `^19.2.0` | Peer of `@noxfabric/ui` |
| `@fontsource-variable/instrument-sans` | `^6` | The UI typeface |
| `@fontsource/commit-mono` | `^6` | The monospace typeface |

## Entry points

| File | Role |
| --- | --- |
| `index.html` | The Vite entry with `#root` |
| `src/main.tsx` | Mounts one `Theme` and imports `@noxfabric/ui/styles.css` once |
| `src/App.tsx` | Theme and density controls over the resource list |
| `src/adapter.ts` | The typed `ResourceAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic, empty and error fixtures |
| `src/types.ts` | The `Resource` record these screens read |
| `src/styles.css` | Application layout, using only `--nf-*` tokens |

## Typed API and rendering boundary

The screen is host-controlled. `App` takes a `createAdapter` prop and calls only
the `ResourceAdapter` interface, so authorization, validation and persistence
stay behind it. In `src/main.tsx`, point `createAdapter` at your service:

```ts
import { App } from "./App";
import { createInMemoryAdapter } from "./adapter";

createRoot(container).render(
  <App createAdapter={(scenario) => createInMemoryAdapter(scenario)} />,
);
```

`listResources` returns one server page of `{ rows, total }` and forwards an
`AbortSignal` so a new query cancels the one still in flight. `createResource`
posts the new record and returns what the server stored. Throw from either
method to raise the error state the screen already designs for.

## Customization

1. Replace `createInMemoryAdapter` with one that calls your API, and pass it as
   `createAdapter` in `src/main.tsx`.
2. Replace the `Resource` type in `src/types.ts` and the `columns` in
   `src/App.tsx` with your own fields.
3. Swap the generator in `src/fixtures.ts` for your fixtures.
4. Brand the console with `@noxfabric/ui` tokens. Do not add colors or fonts, so
   both themes and both densities keep working.

## Tests

The repository type-checks this template and smoke-tests the built preview with
Playwright: keyboard access, accessible labels, both themes and both densities,
and the failure path. Run `npm run check` and `npm run test:browser` from the
repository root.
