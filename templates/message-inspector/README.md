# Message Inspector

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
People find a message and see how it was delivered: a timeline of events,
headers, payloads they can search, and webhook attempts they can replay. The
suppression history says why an address receives messages or not. Links open the
same message, tab and event.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/message-inspector/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/message-inspector/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/message-inspector/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/message-inspector>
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
| `src/Messages.tsx` | The message in the URL, or the search |
| `src/MessageSearch.tsx` | Finds a message by its ID, recipient or subject |
| `src/MessagePage.tsx` | The timeline, headers, payloads and webhooks of one message |
| `src/Suppression.tsx` | The suppression history and the dialog that changes it |
| `src/adapter.ts` | The typed `MessageAdapter` and its in-memory implementation |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `MessageAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

- `findMessages` returns the latest matches, newest first.
- `getMessage` returns the message with its events and webhook attempts, or
  `null` when it does not exist. Keep event IDs stable, because links use them.
- `replayWebhook` sends the webhook again and returns the new attempt, also when
  the endpoint answered with an error. Reject when nothing was sent. Use an
  idempotency key, so that a repeated request does not send it twice.
- `listSuppressionChanges` returns the history of an address, newest first.
  `setSuppressed` changes it and saves the reason.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any method to show its message, so write it for people.

Headers and payloads can hold personal data and secrets. Remove what people
should not see on the server, before it reaches the browser.

The URL holds `search`, `message`, `tab` and `event`,
so reload, Back and shared links work.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Messages` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/messages/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/MessagesPage.tsx
"use client";
import { Messages } from "./messages/Messages";
import { createAdapter } from "../lib/message-api";

const adapter = createAdapter();

export function MessagesPage() {
  return <Messages adapter={adapter} />;
}
```

3. Render it from `app/messages/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/messages.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter` in `src/main.tsx`. Remove
   secrets from headers and payloads on the server.
2. Replace the statuses in `src/types.ts` and the columns in
   `src/MessageSearch.tsx` with your own.
3. Link to a message from other pages with `?message=ID`, and add
   `&tab=Webhooks` or `&event=ID` to open a part of it.
4. Delete `src/fixtures.ts`, `src/shell/sample.ts` and the sample data links in
   `src/shell/Frame.tsx` once the adapter calls a real service.
5. Brand the inspector with `@noxfabric/ui` tokens instead of new colors or
   fonts, so both themes and densities keep working.

## Tests

The repository type-checks this template, runs its source in both Next.js
routers and tests the production build with Playwright: keyboard access,
accessible labels, both themes and densities, and the failure path. From the
repository root, run `npm run check`, then `npm run docs`,
`npm run build:template:next` and `npm run test:browser`.
