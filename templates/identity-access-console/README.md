# Identity and access console

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
People change the permissions of a role after a review, ask why somebody can or
cannot do something, manage API keys with scopes, and search the audit history
of all of it. A saved role changes the next answer, and every change is in the
history.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/identity-access-console/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/identity-access-console/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/identity-access-console/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/identity-access-console>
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
| `src/Identity.tsx` | The tabs, and the page that the URL opens |
| `src/RoleList.tsx` | The roles and their members |
| `src/RolePage.tsx` | The permission editor and the members of one role |
| `src/Access.tsx` | One question about access, and the roles that decide it |
| `src/ApiKeys.tsx` | Creates, rotates and revokes API keys |
| `src/Audit.tsx` | The audit history with filters, pages and an export |
| `src/adapter.ts` | The typed `IdentityAdapter` and its in-memory implementation |
| `src/download.ts` | Saves a file in the browser |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `IdentityAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `listRoles` returns the roles. `getRole` returns the permissions, the members
  and a revision, or `null` when there is no such role.
- `saveRole` gets only the changed permissions with the revision they were made
  on. Reject an older revision, so that two people do not overwrite each other.
  The message shows above the editor, and the edits stay.
- `getDirectory` returns the people, resources and actions to ask about.
  `checkAccess` returns the decision of your policy engine with the roles behind
  it. The page never decides on its own.
- `listApiKeys` returns the keys without their values. `createApiKey` and
  `rotateApiKey` return the new value, which the page shows once and does not
  keep. `revokeApiKey` ends a key.
- `listAuditEvents` returns one page, newest first. `exportAuditEvents` returns
  every match as a file.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any method to show its message, so write it for people.

Hiding a button protects nothing. Check on the server that the session can read
and change access, and record the audit events there. Remove secrets from
`before` and `after` before they reach the browser.

The URL holds `view`, `role`, `principal`, `action`, `resource` and the audit
filters, which start with `audit.`, so reload, Back and shared links work.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Identity` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/identity/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/IdentityPage.tsx
"use client";
import { Identity } from "./identity/Identity";
import { createAdapter } from "../lib/identity-api";

const adapter = createAdapter();

export function IdentityPage() {
  return <Identity adapter={adapter} />;
}
```

3. Render it from `app/identity/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/identity.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter` in `src/main.tsx`. Decide access
   and record audit events on the server.
2. Return your own resources, actions and scopes from the adapter. The editor,
   the questions and the key form follow them.
3. Change the longest lifetime of a key in `src/ApiKeys.tsx`, and enforce it on
   the server.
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
