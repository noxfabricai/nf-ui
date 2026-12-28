# Resource provisioning wizard

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
People create a service or a database in steps that follow their answers, review
the configuration with its estimated cost, and watch the creation run. A draft
can be saved, a failed stage can be retried, and every resource has a link that
also works while it is created.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/provisioning-wizard/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/provisioning-wizard/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/provisioning-wizard/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/provisioning-wizard>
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
| `src/Provisioning.tsx` | What the URL opens: the list, the wizard or a resource |
| `src/ResourceList.tsx` | The resources, with their state and monthly cost |
| `src/CreatePage.tsx` | The wizard, its draft and the request that creates the resource |
| `src/steps.ts` | The steps, their fields and the answers that show them |
| `src/Estimate.tsx` | The price of the reviewed values |
| `src/ResourcePage.tsx` | The stages of the creation, and the settings |
| `src/adapter.ts` | The typed `ProvisioningAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `ProvisioningAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `listResources` returns the resources, newest first. `getOptions` returns the
  regions, sizes and versions that this session can choose.
- `estimateCost` gets the values of the steps that apply, and returns the price
  with an ID.
- `createResource` gets the same values with the ID of the estimate that was on
  the screen, so nobody creates something at a price they did not see. Resolve
  when the creation has started. A retry sends the same `requestId`, so return
  the first resource then.
- `getResource` returns the settings and the IDs of the stages, or `null` when
  there is no such resource. Leave passwords out.
- `subscribeToStage` sends the state of a stage at once and after every change,
  and returns the cleanup. `retryStage` starts a failed stage again.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any method to show its message, so write it for people.

The wizard checks the fields for people. Validate every value again on the
server, and store the password there only as a secret. The draft goes to
`localStorage` without it. Pass a `drafts` storage to `Provisioning` to keep
drafts somewhere else.

The URL holds `view` and `resource`, so reload, Back and shared links work.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Provisioning` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/provisioning/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/ProvisioningPage.tsx
"use client";
import { Provisioning } from "./provisioning/Provisioning";
import { createAdapter } from "../lib/provisioning-api";

const adapter = createAdapter();

export function ProvisioningPage() {
  return <Provisioning adapter={adapter} />;
}
```

3. Render it from `app/resources/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/resources.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter` in `src/main.tsx`, and validate
   the values again on the server.
2. Change the steps in `src/steps.ts`. Set `when` to show a step only for some
   answers, and `persist` to keep a field in the draft.
3. Raise the version of the draft in `src/CreatePage.tsx` when the meaning of a
   field changes.
4. Delete `src/fixtures.ts`, `src/shell/sample.ts` and the sample data links in
   `src/shell/Frame.tsx` once the adapter calls a real service.
5. Brand the wizard with `@noxfabric/ui` tokens instead of new colors or fonts,
   so both themes and densities keep working.

## Tests

The repository type-checks this template, runs its source in both Next.js
routers and tests the production build with Playwright: keyboard access,
accessible labels, both themes and densities, and the failure path. From the
repository root, run `npm run check`, then `npm run docs`,
`npm run build:template:next` and `npm run test:browser`.
