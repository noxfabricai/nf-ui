# Next.js App Router starter

A standalone Next.js 16 and React 19 console built on the published
[`@noxfabric/ui`](https://www.npmjs.com/package/@noxfabric/ui) `0.10.0`. The
server renders a resource list and a detail page. Small client islands handle
the theme, the filters and a create dialog. Synthetic, empty and error fixtures
show every state.

- Preview: [open it in StackBlitz](https://stackblitz.com/github/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter),
  which starts the development server in your browser
- Source: <https://github.com/noxfabricai/nf-ui/tree/main/templates/nextjs-app-router-starter>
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

Next.js serves the app at <http://localhost:3000>.

## Production build

```sh
npm run build
npm run start
```

## Type check

```sh
npm run typecheck
```

## What it installs

| Package | Version | Why |
| --- | --- | --- |
| `@noxfabric/ui` | `0.10.0` | The components, styles and tokens |
| `next` | `16.5.3` | The framework |
| `react`, `react-dom` | `19.3.1` | Peers of `next` and `@noxfabric/ui` |
| `@fontsource-variable/instrument-sans` | `^6` | The UI typeface |
| `@fontsource/commit-mono` | `^6` | The monospace typeface |

## Server and client

| File | Runs on | Role |
| --- | --- | --- |
| `app/layout.tsx` | Server | Imports the styles once and reads the saved theme from cookies |
| `app/page.tsx` | Server | Reads the filters from the URL and streams the list |
| `app/resources/[id]/page.tsx` | Server | One record, or the not found page |
| `app/actions.ts` | Server | The server action behind the create dialog |
| `components/ResourceTable.tsx` | Server | Loads one page of rows and describes the columns as plain data |
| `lib/adapter.ts` | Server only | The typed `ResourceAdapter` and its sample implementation |
| `proxy.ts` | Server | The Content Security Policy |
| `components/ConsoleShell.tsx` | Client | The one `Theme`, with theme and density controls |
| `components/ResourceFilters.tsx` | Client | Writes the filters to the URL |
| `components/CreateResource.tsx` | Client | The dialog, its errors and the confirmation |
| `components/RetryButton.tsx` | Client | Asks the server to render the page again |
| `components/AppLink.tsx` | Client | Passes `next/link` to nf-ui components |

- **Functions stay in client modules.** A server component can pass only plain
  data to a client component. `DataTable` therefore gets columns with `field`
  and `format`, `rowKey="id"` and `pageHref={{ href }}` here. Columns with
  `render` need a client module.
- **Links are real links.** Pass `linkComponent={AppLink}` to nf-ui components.
  Pages, records and filters have URLs, so Back, reload and new tabs work.
- **The theme does not flash.** The layout reads the `theme` and `density`
  cookies, so the first response has the right values and hydration matches.
  `system` follows the device in CSS alone.
- **Dates and numbers match.** `lib/display.ts` sets one locale and time zone
  for the server and the browser.

## Connect your backend

Return your own adapter from `getAdapter` in `lib/adapter.ts`. Pages and actions
call nothing else, so authorization, validation and persistence stay behind it:

```ts
export function getAdapter(): ResourceAdapter {
  return {
    async listResources({ search, region, page, pageSize }) {
      const query = new URLSearchParams({
        search,
        region,
        page: String(page),
        size: String(pageSize),
      });
      const response = await fetch(`https://api.example.com/resources?${query}`);
      if (!response.ok)
        throw new ResourceServiceError("The resources could not be loaded.");
      return response.json();
    },
    // getResource and createResource
  };
}
```

- `listResources` returns one page as `{ rows, total, page }`.
- `getResource` returns a record, or `null` for the not found page.
- `createResource` returns what the server stored.
- Throw `ResourceServiceError` for a failure that people can retry. Its message
  is shown to them. Other errors reach `app/error.tsx` without their details.
- Anyone who can reach the server can call a server action. Check the session
  and permissions in `app/actions.ts` before you write anything.

The sample data lives in the memory of the server. Everyone who uses that
server shares it, and a restart clears it.

## Content Security Policy

`proxy.ts` sends a policy with a new nonce for each request, and Next.js adds
the nonce to its scripts. This needs pages that render per request, so a page
cannot be static while the policy uses a nonce. `style-src-attr` allows style
attributes because `DataTable` sets its column widths with them. The
[policy guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md)
lists what each component needs. Add the origins of your images, fonts and APIs.
The StackBlitz preview runs without the policy, because StackBlitz adds scripts
of its own to the page.

## Customization

1. Return your adapter from `getAdapter`, as shown above.
2. Replace the `Resource` type in `lib/types.ts`, the columns in
   `components/ResourceTable.tsx` and the details in
   `app/resources/[id]/page.tsx` with your own fields.
3. Delete `components/SampleData.tsx`, `lib/fixtures.ts` and the `source`
   parameter in `lib/query.ts` once the adapter calls a real service.
4. Brand the console with `@noxfabric/ui` tokens. Do not add colors or fonts, so
   both themes and both densities keep working.

## Tests

The repository type-checks this template and tests its production build with
Playwright: server rendering, the policy, keyboard access, links, both themes
and densities, and the failure path. From the repository root, run
`npm run check`, then `npm run docs`, `npm run build:template:next` and
`npm run test:browser`.
