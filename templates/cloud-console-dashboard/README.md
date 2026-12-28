# Cloud console dashboard

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
It shows one scope at a time: an organization, project, environment and
region. Usage metrics, quotas, recent activity and incident banners follow the
scope, and each panel loads and fails on its own.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/cloud-console-dashboard/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/cloud-console-dashboard/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/cloud-console-dashboard/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/cloud-console-dashboard>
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
| `src/Dashboard.tsx` | The scope, the navigation and the page beside it |
| `src/Overview.tsx` | Usage metrics, charts and the summaries of the other pages |
| `src/Activity.tsx` | The activity table and its page |
| `src/Quotas.tsx` | The usage meters and their page |
| `src/Announcements.tsx` | Incident and maintenance banners |
| `src/adapter.ts` | The typed `DashboardAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `DashboardAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `getMetrics` returns the totals of this period and of the one before it, and
  the points of both charts. Return `null` while there is no traffic.
- `listQuotas` returns what is used and allowed. A quota at 80% of its limit
  shows as near the limit.
- `listActivity` returns one page as `{ rows, total, page }`, newest first.
- `listAnnouncements` returns the incidents and maintenance for the scope, with
  the ones this user dismissed. `dismissAnnouncement` saves a dismissal. It
  ends when the severity of the event changes.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any method to show its message, so write it for people.

The `scopes` prop lists what the session can open, and the first one is the
default. A scope in the URL that is not on the list is ignored, but check it on
the server as well.

The URL holds `organization`, `project`, `environment`, `region`, `view`, `period`, `kind` and `page`,
so reload, Back and shared links work.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Dashboard` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/dashboard/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/DashboardPage.tsx
"use client";
import { Dashboard } from "./dashboard/Dashboard";
import { createAdapter, scopes } from "../lib/dashboard-api";

const adapter = createAdapter();

export function DashboardPage() {
  return <Dashboard adapter={adapter} scopes={scopes} />;
}
```

3. Render it from `app/dashboard/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/dashboard.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter`, and pass the scopes of the
   session to App in `src/main.tsx`.
2. Add pages to `viewLabels` and Dashboard in `src/Dashboard.tsx`. The
   navigation follows the list.
3. Change the metrics in `src/types.ts` and `src/Overview.tsx`, and the activity
   columns in `src/Activity.tsx`.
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
