# Observability workspace

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
It shows metrics, requests, one trace and live logs for the same time range,
service and correlation ID. Open a request to see its trace and only its logs.
The URL holds the filters, and each panel loads and fails on its own.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/observability-workspace/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/observability-workspace/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/observability-workspace/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/observability-workspace>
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
| `src/Workspace.tsx` | The filters in the URL and the panels that share them |
| `src/Filters.tsx` | The service and the correlation ID |
| `src/MetricsPanel.tsx` | The totals and the charts |
| `src/RequestsPanel.tsx` | The latest requests, with links to their traces |
| `src/TracePanel.tsx` | The spans of one request, with links to their logs |
| `src/LogsPanel.tsx` | The live or fixed log stream |
| `src/query.ts` | The time range in the URL, and times in its zone |
| `src/adapter.ts` | The typed `ObservabilityAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `ObservabilityAdapter` that `createAdapter` returns, so
data, authorization and side effects stay with the host. In `src/main.tsx`, pass
your own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `getMetrics` returns samples of the successful and failed requests and of the
  latency. Send several for each of the 30 bars of a chart. When the range has a
  `comparison` period, return its samples as well, each instant once. Return
  `null` while there is nothing to measure.
- `listRequests` returns the latest requests, newest first. The correlation ID of
  each one is also on its trace and its logs.
- `getTrace` returns the spans of a correlation ID at any time, or `null`. The
  screen offers the time of a trace that is outside the range.
- `subscribeToLogs` sends the records of the range to `sink.append`, and returns
  the cleanup. With `isLive`, keep sending new ones. Give each record a unique ID,
  call `sink.disconnected()` when the connection is lost and `sink.dropped()` with
  the number of records that were left out. Remove secrets on the server.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any read to show its message, so write it for people.

The `services` prop lists what the session can read. A service in the URL that is
not on the list is ignored, but check it on the server as well.

The URL holds `from`, `to`, `zone`, `compareFrom`, `compareTo`, `service` and
`correlation`. Times are in UTC epoch milliseconds, so a link shows the same range
to everyone. Without `from` and `to`, the screen follows the last hour.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Workspace` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/observability/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/ObservabilityPage.tsx
"use client";
import { Workspace } from "./observability/Workspace";
import { createAdapter, services } from "../lib/observability-api";

const adapter = createAdapter();

export function ObservabilityPage() {
  return <Workspace adapter={adapter} services={services} />;
}
```

3. Render it from `app/observability/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/observability.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter`, and pass the services of the
   session to App in `src/main.tsx`.
2. Change the measures in `src/types.ts` and `src/MetricsPanel.tsx`, and the
   request columns in `src/RequestsPanel.tsx`.
3. Set the time zones and the periods with the `zones` and `presets` props of
   `TimeRangePicker` in `src/Workspace.tsx`.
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
