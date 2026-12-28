# Collection Explorer

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
It browses any collection of records. People filter with text or fields, save
views, choose columns, run actions on a selection or on every match, and open a
record beside the table. The sample collection is an email log.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/collection-explorer/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/collection-explorer/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/collection-explorer/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/collection-explorer>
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
| `src/CollectionExplorer.tsx` | The table, the selection and the open record |
| `src/collection.tsx` | Describes the sample collection: columns, filter fields, actions and detail |
| `src/Toolbar.tsx` | The filter, the saved views and the columns |
| `src/RecordDetail.tsx` | Loads the record in the URL |
| `src/view.ts` | Reads and writes the view in the URL, and stores saved views |
| `src/adapter.ts` | The typed `CollectionAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `CollectionAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `list` returns one page of matches as `{ rows, total, page }`. `query` is text
  such as `status:bounced AND attempts>1`. `parseFilter` from
  `@noxfabric/ui/models` turns it into a tree that a server can translate.
- `listIds` returns the ID of every match, for actions on more than one page.
- `get` returns one record, or `null` when it does not exist. A link to a record
  works on any page of the table.
- `runAction` changes one record. Reject to report that record as failed. The
  others still run, and people can retry the failed ones.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any method to show its message, so write it for people.

The `storage` prop keeps the saved views. It defaults to `localStorage`, so the
views stay in one browser. Pass your own `StorageAdapter` to share them.

`CollectionExplorer` is generic. Describe your record with a `Collection<T>`, as
`src/collection.tsx` does:

```tsx
export const databases: Collection<Database> = {
  label: "Databases",
  description: "Every database in this project.",
  getId: (database) => database.id,
  columns: [
    { field: "name", label: "Name", width: 200 },
    { field: "region", label: "Region", width: 140 },
  ],
  filterFields: { name: "text", region: "text" },
  filterHint: "Search for text, or use fields: region:us-east-1",
  defaultSort: { field: "name", ascending: true },
  actions: [{ id: "restart", label: "Restart" }],
  renderDetail: (database) => <h2>{database.name}</h2>,
};
```

The URL holds `q`, `sort`, `asc`, `page`, `columns` and `record`,
so reload, Back and shared links work.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `CollectionExplorer` inside them
instead and leave out `App.tsx` and `src/shell/Frame.tsx`. Import
`@noxfabric/ui/styles.css` once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/collection-explorer/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/EmailLogsPage.tsx
"use client";
import { emailLogCollection } from "./collection-explorer/collection";
import { CollectionExplorer } from "./collection-explorer/CollectionExplorer";
import { browserStorage, starterViews } from "./collection-explorer/view";
import { createAdapter } from "../lib/email-log-api";

const adapter = createAdapter();
// Keeps saved views in this browser. The argument lists the first ones.
const savedViews = browserStorage(starterViews({}));

export function EmailLogsPage() {
  return (
    <CollectionExplorer
      collection={emailLogCollection}
      adapter={adapter}
      storage={savedViews}
    />
  );
}
```

3. Render it from `app/collection-explorer/page.tsx`. Let the adapter call your
   route handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/collection-explorer.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter` in `src/main.tsx`. Check the
   filter and sort fields on the server.
2. Describe your record in `src/types.ts` and `src/collection.tsx`: columns,
   filter fields, actions and detail.
3. Replace the views everyone starts with in `src/App.tsx`, or pass a
   `StorageAdapter` that saves to your service.
4. Delete `src/fixtures.ts`, `src/shell/sample.ts` and the sample data links in
   `src/shell/Frame.tsx` once the adapter calls a real service.
5. Brand the explorer with `@noxfabric/ui` tokens instead of new colors or
   fonts, so both themes and densities keep working.

## Tests

The repository type-checks this template, runs its source in both Next.js
routers and tests the production build with Playwright: keyboard access,
accessible labels, both themes and densities, and the failure path. From the
repository root, run `npm run check`, then `npm run docs`,
`npm run build:template:next` and `npm run test:browser`.
