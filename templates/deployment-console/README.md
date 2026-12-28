# Deployment and rollback console

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
It lists the services and opens one of them: the progress of its deployment, its
revisions, and the services that depend on it. Choose a revision to compare its
configuration with the current one, then review the plan to roll back.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/deployment-console/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/deployment-console/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/deployment-console/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/deployment-console>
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
| `src/Deployments.tsx` | The service in the URL, or the list of them |
| `src/ServiceList.tsx` | The latest deployment of each service |
| `src/ServicePage.tsx` | The progress and the revisions of one service |
| `src/Rollback.tsx` | The comparison, the plan and its confirmation |
| `src/Impact.tsx` | The services that a change can affect |
| `src/adapter.ts` | The typed `DeploymentAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `DeploymentAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `listServices` returns the latest deployment of each service. While one is
  running, the list is read again every five seconds.
- `getDeployment` returns the service, its revisions and the IDs of the stages, or
  `null` when there is no such service. Leave secrets out of `config`.
- `subscribeToStage` sends the state of a stage at once and after every change,
  and returns the cleanup. The page reads the deployment again when it has ended.
- `listDependencies` returns every service and what it depends on.
- `previewRollback` changes nothing. It returns the plan that people review: the
  changes, the downtime and the monthly cost.
- `rollBack` starts the rollback of a reviewed plan. Check the permission, the plan
  ID and both revisions on the server, and reject a plan that is out of date.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any method to show its message, so write it for people. In the sample
data, the rollback to `r41` of the Checkout API fails.

The URL holds `service` and `revision`, so a comparison can be shared before
someone rolls back.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Deployments` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/deployments/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/DeploymentsPage.tsx
"use client";
import { Deployments } from "./deployments/Deployments";
import { createAdapter } from "../lib/deployment-api";

const adapter = createAdapter();

export function DeploymentsPage() {
  return <Deployments adapter={adapter} />;
}
```

3. Render it from `app/deployments/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/deployments.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter` in `src/main.tsx`.
2. Change the states in `src/types.ts`, and the columns in `src/ServiceList.tsx`
   and `src/ServicePage.tsx`.
3. Ask for more before a rollback, such as a reason or an approval, in
   `src/Rollback.tsx`.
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
