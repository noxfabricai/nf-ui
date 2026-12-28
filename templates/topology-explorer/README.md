# Infrastructure topology explorer

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
It shows the resources of an environment as a tree and as a dependency graph.
Both select the resource in the inspector, which links to the ones around it. Show
the impact of a change to mark everything that depends on the selection.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/topology-explorer/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/topology-explorer/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/topology-explorer/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/topology-explorer>
- Manifest: [template.json](template.json)

It is a separate project, outside the repository workspaces, so it installs the
published package instead of the one in this checkout.

## Requirements

Node.js 24 or newer and npm 11.

## Commands

```sh
npm ci              # clean install
npm run dev         # development server at http://localhost:5173
npm run build       # type check, then the production build in dist/
npm run preview     # serves the production build
npm run typecheck   # type check only
```

The build uses `base: "./"`, so the same output also runs from a subfolder.

## What it installs

| Package | Version | Why |
| --- | --- | --- |
| `@noxfabric/ui` | `0.7.0` | The components, styles and tokens |
| `react`, `react-dom` | `^19.2.0` | Peers of `@noxfabric/ui` |
| `@fontsource-variable/instrument-sans` | `^6` | The UI typeface |
| `@fontsource/commit-mono` | `^6` | The monospace typeface |

## Entry points

| File | Role |
| --- | --- |
| `src/main.tsx` | Imports the styles once and mounts `App` |
| `src/App.tsx` | Joins the adapter, the frame and the screen |
| `src/Explorer.tsx` | The environment, the selection in the URL and the graph |
| `src/ResourceList.tsx` | The resource tree, which loads a group when it opens |
| `src/Inspector.tsx` | The details and the relations of the selected resource |
| `src/adapter.ts` | The typed `TopologyAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `TopologyAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `listGroups` returns the branches of the tree, and `listResources` the resources
  of one branch when it opens. A branch that fails can be tried again on its own.
- `getGraph` returns every resource of the environment with the IDs of the ones it
  depends on. Cycles are fine.
- `getResource` returns the details of one resource, or `null` when the environment
  does not have it. Leave secrets out of `configuration`.

Use the same resource IDs in all of them. Reads get an `AbortSignal` as
`options.signal`. Forward it to `fetch`. Throw an `Error` from any method to show
its message, so write it for people.

The `environments` prop lists what the session can open, and the first one is the
default. An environment in the URL that is not on the list is ignored, but check it
on the server as well.

The URL holds `environment`, `resource` and `impact`, so a link opens the same
selection. Without `resource`, the first one of the graph is selected.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Explorer` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/topology/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/TopologyPage.tsx
"use client";
import { Explorer } from "./topology/Explorer";
import { createAdapter, environments } from "../lib/topology-api";

const adapter = createAdapter();

export function TopologyPage() {
  return <Explorer adapter={adapter} environments={environments} />;
}
```

3. Render it from `app/topology/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/topology.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter`, and pass the environments of
   the session to App in `src/main.tsx`.
2. Group the tree by region, team or account in `listGroups` and
   `listResources`.
3. Change the details in `src/types.ts` and `src/Inspector.tsx`.
4. Delete `src/fixtures.ts`, `src/shell/sample.ts` and the sample data links in
   `src/shell/Frame.tsx` once the adapter calls a real service.
5. Brand the console with `@noxfabric/ui` tokens instead of new colors or fonts,
   so both themes and densities keep working.

## Tests

The repository type-checks this template, runs its source in both Next.js
routers and tests the production build with Playwright: keyboard access,
accessible labels, both themes and densities, and the failure path. From the
repository root, run `npm run check`, then `npm run docs`,
`npm run build:template:next` and `npm run test:browser`.
