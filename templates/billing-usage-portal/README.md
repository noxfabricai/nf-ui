# Billing and usage portal

A standalone Vite 8 and React 19 template built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.7.0`.
People choose a billing account and see its costs by service, region and
project, its quotas and budgets, and its invoices. Every account has its own
currency. The sample has accounts in US dollars, euros and Japanese yen, and an
invoice in another currency than its account.

- Preview: <https://noxfabricai.github.io/nf-ui/templates/billing-usage-portal/>, with its
  [empty](https://noxfabricai.github.io/nf-ui/templates/billing-usage-portal/?source=empty)
  and [error](https://noxfabricai.github.io/nf-ui/templates/billing-usage-portal/?source=error)
  fixtures
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/billing-usage-portal>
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
| `src/Billing.tsx` | The account, the tabs and the page that the URL opens |
| `src/Costs.tsx` | The cost breakdown of a month, with an export |
| `src/Usage.tsx` | Quota alerts, usage and requests for a higher limit |
| `src/Budgets.tsx` | The budgets, and the alert rule of one of them |
| `src/Invoices.tsx` | The invoices and their statements |
| `src/adapter.ts` | The typed `BillingAdapter` and its in-memory implementation |
| `src/download.ts` | Saves a file in the browser |
| `src/fixtures.ts` | The synthetic data |
| `src/types.ts` | The records these screens read |
| `src/shell/Frame.tsx` | The one `Theme`, the header and the sample data links |
| `src/shell/load.tsx` | Loading, errors and retries |
| `src/shell/url.tsx` | The state in the URL, and links that change it |

## Connect your backend

`App` calls only the `BillingAdapter` that `createAdapter` returns, so data,
authorization and side effects stay with the host. In `src/main.tsx`, pass your
own in place of the sample one:

```tsx
<App createAdapter={() => myAdapter} />
```

Keep `createAdapter` outside the component, so that it stays the same function.

The `accounts` prop lists what the session can open, and the first one is the
default. An account in the URL that is not on the list is ignored, but check it
on the server as well.

- `getCosts` returns the entries of a month and of the one before it, and the
  time up to which costs have arrived. Return the latest month when `period` is
  empty, and `null` when there are no costs.
- `getUsage` returns the quotas, the limits that people can ask to raise and
  their requests. `requestIncrease` sends a new one.
- `listBudgets` returns the budgets of this month with their forecast.
  `saveBudgetRule` saves who gets an alert and when. Your service sends it.
- `listInvoices` returns the invoices, newest first, each with its own currency.
  `downloadInvoice` returns the statement as a file.

Reads get an `AbortSignal` as `options.signal`. Forward it to `fetch`. Throw an
`Error` from any method to show its message, so write it for people.

Send amounts in major units, such as dollars, rounded as they are billed. The
portal formats them with the decimals of their currency and never adds up two
currencies. Convert on the server if you need a total over accounts, and say
which rate you used.

The URL holds `account`, `view`, `period`, `group`, `service`, `region`,
`project`, `compare` and `budget`, so reload, Back and shared links work.

## Use it in a Vite app

Copy `src/` without `main.tsx` and `global.css`, and render `App`. When your app
already has a `Theme` and a layout, render `Billing` inside them instead and
leave out `App.tsx` and `src/shell/Frame.tsx`. Import `@noxfabric/ui/styles.css`
once.

## Use it in Next.js

These steps start from the
[Next.js App Router starter](https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
which has the `Theme`, the styles and the layout.

1. Copy `src/` to `components/billing/`, without `main.tsx`, `global.css`,
   `App.tsx` and `shell/Frame.tsx`.
2. Create the adapter in a client module, because a server component cannot pass
   functions:

```tsx
// components/BillingPage.tsx
"use client";
import { Billing } from "./billing/Billing";
import { createAdapter, accounts } from "../lib/billing-api";

const adapter = createAdapter();

export function BillingPage() {
  return <Billing adapter={adapter} accounts={accounts} />;
}
```

3. Render it from `app/billing/page.tsx`. Let the adapter call your route
   handlers, and check the session there.

In the Pages Router, import the styles in `pages/_app.tsx` and render the same
client module from `pages/billing.tsx`.

All modules run in the browser. The server renders the loading state, and the
data arrives after the page hydrates. Links inside the screen change the query
string with the browser's history, which both routers support. Under a Content
Security Policy, see what each component needs in the
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md).

## Customization

1. Return your own adapter from `createAdapter`, and pass the accounts of the
   session to App in `src/main.tsx`.
2. Change the dimensions in `src/Costs.tsx` to the ones of your cost data, such
   as team or environment.
3. Return your own quotas and limits from `getUsage`. The meters, the alerts and
   the request form follow them.
4. Delete `src/fixtures.ts`, `src/shell/sample.ts` and the sample data links in
   `src/shell/Frame.tsx` once the adapter calls a real service.
5. Brand the portal with `@noxfabric/ui` tokens instead of new colors or fonts,
   so both themes and densities keep working.

## Tests

The repository type-checks this template, runs its source in both Next.js
routers and tests the production build with Playwright: keyboard access,
accessible labels, both themes and densities, and the failure path. From the
repository root, run `npm run check`, then `npm run docs`,
`npm run build:template:next` and `npm run test:browser`.
