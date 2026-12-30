# @noxfabric/ui

Run `npx @noxfabric/cli init` in a React project. It installs this package and prints the next steps. `npm install @noxfabric/ui` installs it without them.

Use `@noxfabric/ui-sdk` for the offline component catalog or run `npx --package=@noxfabric/cli noxfabric list` to browse from the terminal.


Typed React primitives for infrastructure software. Import the CSS once and place components inside Theme. No Tailwind configuration is required.

```tsx
import '@noxfabric/ui/styles.css'
import { Theme, Button, StatusIndicator, Metric, CopyButton } from '@noxfabric/ui'

export function Summary() {
  return (
    <Theme theme="dark" density="compact">
      <StatusIndicator status="success">Active</StatusIndicator>
      <Metric label="Requests" value="120" />
      <CopyButton text="req_123" />
      <Button type="submit" tone="primary">Save changes</Button>
    </Theme>
  )
}
```

Use a client module for event handlers in Next.js. CopyButton handles its own client boundary. Supply formatted metric values to keep server and client output consistent. Customize the scoped CSS variables on your Theme element.

The catalog at `@noxfabric/ui/components.json` lists examples and rendering boundaries. The generated TypeScript declarations define the full API.

[Repository and examples](https://github.com/noxfabricai/nf-ui) · [Changelog](https://github.com/noxfabricai/nf-ui/blob/main/CHANGELOG.md) · MIT

## Buttons, status and foundation tokens

Button and CopyButton accept `size="small"` and an `icon` element from any icon set. Icons are decorative, so give an icon-only Button an `aria-label`. CopyButton has an `iconOnly` form that keeps `label` as its accessible name and announces the result in a separate live region. StatusIndicator accepts an `icon`, `marker="none"` and `size="small"`, and always keeps its text label.

Theme defines these tokens for your own layouts:

| Tokens | Use |
| --- | --- |
| `--nf-space-xs` to `--nf-space-xl` | 4, 8, 12, 16 and 24px spacing |
| `--nf-text-xs`, `-sm`, `-md`, `-lg`, `-figure`, `-xl` | 12, 13, 14, 16, 20 and 24px type |
| `--nf-radius`, `--nf-radius-sm`, `--nf-radius-xs` | 6px controls and panels, 4px nested items, 3px chart marks |
| `--nf-font-ui`, `--nf-font-heading`, `--nf-font-mono` | Font stacks |
| `--nf-accent`, `--nf-on-accent`, `--nf-accent-ink` | Primary fill, the text on it, and accent-colored links, selection marks and native controls |
| `--nf-danger-fill`, `--nf-on-danger` | Destructive button fill and its text |
| `--nf-chart-1` to `--nf-chart-6` | Categorical series, separate from the status colors |
| `--nf-shadow-raised`, `--nf-shadow-overlay`, `--nf-backdrop` | Elevation and the dialog backdrop |
| `--nf-hover`, `--nf-pressed` | Translucent washes on buttons |
| `--nf-focus`, `--nf-focus-width`, `--nf-focus-offset` | Focus ring, independent of `--nf-accent` |
| `--nf-control-edge` | Boundary of inputs, selects and resize handles |
| `--nf-control-small` | Height of small buttons |

### Contrast

In the default themes, the focus ring and input boundaries reach at least 3:1 against adjacent surfaces, and button and status text reaches 4.5:1. WCAG 2.2 exempts inactive controls from both minimums. Disabled buttons use neutral colors and keep their text at 4.5:1, but their borders are intentionally below 3:1. Secondary button borders are also below 3:1, because the text label identifies the control. The six chart colors reach 3:1 against the surface. Check contrast again when you override colors.

## Theme modes

Theme defaults to `theme="light"`. Four modes are available:

| Mode | Result |
| --- | --- |
| `light`, `dark` | Always that theme |
| `system` | Follows the device setting |
| `inherit` | Follows the nearest ancestor with `data-theme` set to `light`, `dark` or `system`. It is light when there is none |

The ancestor can be another Theme or your own element, such as `<html data-theme="system">`. The modes are plain CSS, so server-rendered pages paint correctly before hydration or without JavaScript. An inherited Theme takes the mode only. Tokens set directly on the outer Theme stay there.

nf-ui never injects a script. To apply a stored preference before paint, set `data-theme` on html from the inline script that your content security policy already allows, and use `theme="inherit"` below it:

```html
<html data-theme="system">
  <head>
    <script nonce="{your request nonce}">
      const saved = localStorage.getItem("theme")
      if (saved === "light" || saved === "dark")
        document.documentElement.dataset.theme = saved
    </script>
  </head>
</html>
```

In Next.js, add `suppressHydrationWarning` to html, because the script changes the attribute before React starts.

## Brand inputs

Set brand inputs on any ancestor, and every Theme below it picks them up. The default palette stays in place without them.

```css
:root {
  --nf-brand-light-paper: #f5f8ff;
  --nf-brand-light-surface: #ffffff;
  --nf-brand-light-ink: #0f1b3d;
  --nf-brand-light-accent: #2563eb;
  --nf-brand-light-on-accent: #ffffff;
  --nf-brand-dark-accent: #7aa2ff;
  --nf-brand-dark-on-accent: #0b1430;
}
```

Every color and shadow token has a `--nf-brand-light-*` and a `--nf-brand-dark-*` input. Font, type size and radius tokens have one shared input, such as `--nf-brand-font-ui` or `--nf-brand-radius`. The font inputs accept the names that font loaders generate, for example `variable: "--nf-brand-font-ui"` with `next/font`. Headings use the surrounding font until `--nf-brand-font-heading` is set.

Values are chosen in this order:

1. A token set on the Theme, such as `style={{ "--nf-accent": "#2563eb" }}`. It applies to that Theme only.
2. The brand input.
3. For `sub`, `line`, `edge`, `quiet` and `tint`, a mix of the brand ink and surface when both are set.
4. The default.

Links, selection marks and native controls use `accent-ink`, which follows the accent. Give a pale accent a darker `accent-ink` in the light theme. `sub`, `control-edge`, `focus`, `danger-fill` and `on-danger` are the other inputs to adjust when a palette needs more contrast. The defaults and a blue and a yellow brand are tested in both themes. Other palettes need their own checks. `npx --package=@noxfabric/cli noxfabric theme brand.json` writes the CSS from a JSON file and reports the contrast of common token pairs.

## Forms

Field, TextInput, TextArea, Select, Checkbox, RadioGroup and Switch render native controls. They forward refs and native attributes, support `value` and `defaultValue`, and submit through FormData.

```tsx
import { Button, Field, Select, TextInput } from '@noxfabric/ui'

<form action={saveProject}>
  <Field label="Name" error={errors.name} required>
    <TextInput name="name" defaultValue={values.name} />
  </Field>
  <Field label="Region" hint="You cannot change this later.">
    <Select name="region" defaultValue="eu-west">
      <option value="eu-west">Europe West</option>
    </Select>
  </Field>
  <Button type="submit" tone="primary">Create project</Button>
</form>
```

- **Labels.** Field links its label, hint and error to the control. Checkbox and Switch take their own `label`, and RadioGroup names its fieldset with one. Keep the label the same when the state changes, and announce results separately.
- **Server actions.** Render the form from a server component and return errors from the action. With JavaScript off, the form still submits. React resets uncontrolled controls after an action, so return the submitted values and give the fields a new `key`, as in `apps/next/app/forms`.
- **Form libraries.** Spread the props that a library returns, such as `{...register("name")}`, onto a control. RadioGroup forwards its ref to the fieldset, so connect it with `value` and `onChange`.
- **Other controls.** Give Field a `controlId`, use it as the ID of your control, and point `aria-describedby` at `{controlId}-hint` and `{controlId}-error`.

The host validates, authorizes and saves. Browser validation is a convenience, so check every value again on the server.

## Console primitives

| Component | Used inside nf-ui by | Next to adopt it |
| --- | --- | --- |
| Dialog, ConfirmDialog | DeleteDialog, UnsavedChangesGuard, ApiKeyManager, SecretManager | CommandPalette |
| Notice | ApiKeyManager, RoleEditor | NetworkAllowlistEditor |
| EmptyState | OperationsCenter, PermissionsMatrix, CommandPalette, ResourcePicker | DataTable, KeyValueEditor |
| Pagination | DataTable | ResourcePicker |
| DescriptionList | ResourceWizard | AuditLogExplorer |
| Skeleton | Metric, CommandPalette, ResourcePicker | DataTable |
| Breadcrumbs, LinkButton | Next.js examples | Navigation, Vite console |
| Tabs, NavTabs | Next.js examples | MessageInspector, Navigation |
| Toast, Panel, PageHeader | Next.js examples | Vite console |

The last column is the rollout order. Each component moves over in the release that reworks it, and a new variant is added only when two of these consumers need it.

Use NavTabs when every tab has a URL, and Tabs for views inside one page. Pagination takes `pageHref` for real links or `onPageChange` for paging in place. With both, unmodified clicks call `onPageChange`. Dialog and ConfirmDialog are open while rendered, so render them only when needed. Illustrations come from your app.

## Links and routing

Give Navigation items, Breadcrumbs, NavTabs and LinkButton an `href` and they render native anchors. Copying the address, opening a new tab and navigating without JavaScript all work. Use Button for actions that change something, and LinkButton to go somewhere.

To navigate through your router, pass its link as `linkComponent`. It receives `href` and native anchor props. In the App Router, re-export the link from a client module first, because server components cannot pass the original to a client component:

```tsx
// AppLink.tsx
"use client"
export { default as AppLink } from 'next/link'
```

```tsx
<Navigation
  workspace="acme"
  current="invoices"
  linkComponent={AppLink}
  items={[
    { id: 'invoices', label: 'Invoices', href: '/invoices' },
    { id: 'alerts', label: 'Alerts', href: '/alerts', badge: { value: 3, label: '3 open alerts' } },
  ]}
/>
```

The Pages Router can pass `next/link` directly. For a router whose link takes another prop, write a small adapter, such as `({ href, ...props }) => <RouterLink to={href} {...props} />`.

- **Handling clicks yourself.** When `onNavigate`, `onPageChange` or `onOpen` is set together with a URL, it replaces the navigation for unmodified clicks. Clicks with Ctrl, Command, Shift or Alt still go to the browser. Leave the callback out when the link or `linkComponent` should navigate.
- **Items without a URL.** A Navigation item without `href` is a button when `onNavigate` is set, and a heading for its children otherwise.
- **Counts.** `badge.label` is read as the description of the item, so its name stays the same when the count changes.
- **Commands.** CommandPalette results with `run` are buttons. Results with `href` are links. Choosing one closes the palette and returns focus to the control that opened it, then follows the link.
- **Safe URLs.** Link props are used as given, so pass only URLs that your application builds. Run URLs from records or users through `safeHref` from `@noxfabric/ui/models`. It accepts relative URLs and http, https, mailto and tel, and returns undefined for the rest. DataTable does this for `hrefField` and `rowHref`. The check does not limit the destination host.

## Server tables

DataTable has three modes:

| Mode | Rows you pass | Footer |
| --- | --- | --- |
| `client` (default) | All of them | A pager when `onPageChange`, `pageHref` or `virtual` is set |
| `server` | One page, with `page` and `pageSize` | A pager when `pageHref` or `onPageChange` is set, or the range alone |
| `unpaged` | The ones to show | The count, when `total` or `hasNext` says there are more |

Pass `total` when you know it. Otherwise pass `hasNext`, and the footer reads "11–20 of more than 20" until the last page.

Everything in this table is plain data, so it can come straight from a server component or `getServerSideProps`:

```tsx
<DataTable
  label="Invoices"
  mode="server"
  page={page}
  pageSize={25}
  total={total}
  pageHref={{ href: '/invoices?status=open' }}
  linkComponent={AppLink}
  rows={invoices}
  rowKey="number"
  columns={[
    { field: 'number', label: 'Invoice', hrefField: 'url' },
    { field: 'issued', label: 'Issued', format: { type: 'date' } },
    { field: 'amount', label: 'Amount', format: { type: 'currency', currency: 'USD' } },
  ]}
/>
```

- **Formats.** `code`, `number`, `currency`, `percent`, `date`, `date-time`, `boolean` and `status`. Dates show the exact ISO time on hover. The locale and zone come from [LocaleProvider](#localization), or are `en-US` and UTC, so the server and the browser produce the same text. Missing values show a dash that is read as "No value".
- **Links.** `hrefField` links a cell to the URL in another field. `rowHref` adds an Open link to each row. Rows are never wrapped in links, so buttons and inputs in cells keep working. `pageHref` sets one query parameter, `page` unless you name another, and keeps the rest of the URL.
- **Custom cells.** Columns with `render` still work. They are functions, so define them in a client module.
- **Column features.** Pinning and resizing are on in client mode and off in the other modes. Turn them on with `columnFeatures={["pin", "resize"]}`, or off with an empty array. `sortable: false` leaves a column out of `onSortChange`.
- **Slots.** `toolbar` holds controls above the table. `loadingContent` replaces the loading message.
- **Small screens.** The table scrolls sideways. There is no stacked layout, because it would separate values from their headers for screen readers.
- **Exports.** Put the export link in `toolbar` only when the user may export, and check the permission again in the route that returns the file. `apps/next/app/audit-export` shows both.

## Localization

Library text is English by default. Wrap your console in LocaleProvider to translate it and to format numbers, dates and times:

```tsx
import { LocaleProvider } from '@noxfabric/ui'
import type { Messages } from '@noxfabric/ui/messages'

const german: Messages = {
  CopyButton: { copy: 'Kopieren', copied: 'Kopiert' },
  DataTable: { rangeOf: '{range} von {total}' },
  BulkActionBar: {
    confirmTitle: {
      one: '{action} · {count} Datensatz?',
      other: '{action} · {count} Datensätze?',
    },
  },
}

<LocaleProvider locale="de-DE" timeZone="Europe/Berlin" messages={german}>
  <Console />
</LocaleProvider>
```

- **Messages.** `messages` from `@noxfabric/ui/messages` has the English text of every component, including names that only screen readers use. Messages are plain data, so load them from JSON or pass them from a server component. Anything you leave out stays in English.
- **Placeholders and plurals.** Keep the placeholders of the English text, such as `{count}`, in any order. A counted message has one form for each [plural category](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules) of the language, and `other` is required.
- **One component.** Pass `messages` to a component to change only its text. Text props such as `label` win, then `messages`, then the nearest provider, then English. A component inside another one, such as the pager of DataTable, takes its text from the provider. Checkbox, Switch and RadioGroup share the `Field` messages.
- **Numbers.** `locale` sets the format of numbers, currency and dates. The `locale` prop of DataTable still wins.
- **Time zones.** Without `timeZone`, timestamps show UTC. With it, they show local time and keep the exact time in the title. Dates without a time stay on their day. Charts use the zone of their range, and a column can set its own zone.
- **What stays in UTC.** Audit filters, URLs, exports and values in callbacks do not change with the locale or the time zone.
- **Server rendering.** nf-ui does not read the language or zone of the browser. Pass the same values on the server and the client. Server components can render LocaleProvider.
- **Errors.** Errors that `@noxfabric/ui/models` throws for people to read keep their English `message` and add a `messageKey` and `messageParams`. Pass them to `formatMessage` to translate them yourself.
- **What is not translated.** Your own labels and data, identifiers, and format names such as JSON, YAML and UTC.

The Next.js examples show this at `/locale/de` and `/locale-classic/de`. `/locale/en-XA` marks all library text with brackets, which makes untranslated text easy to find.

## Collections and workspaces

Version 0.2 adds DataTable, FilterBuilder, SavedViews, ResourceTree, SplitPanel, CommandPalette, ResourcePicker, ComparisonTable, BulkActionBar, ScopeSwitcher, Navigation and OperationsCenter. Use these in a client module when supplying callbacks. Keep authorization, storage, data fetching and mutations in the host application.

Import query and URL helpers from [`@noxfabric/ui/models`](#functions-without-react). Pass stable resource IDs, scope cache keys by workspace and abort obsolete searches using the supplied signal. Use the paged table for variable-height content.

[Explore live examples and prop contracts](https://ui.noxfabric.com/#DataTable)

## Observability and debugging

Version 0.3 includes TimeRangePicker, ChartPanel, MetricsExplorer, LiveLogViewer, TraceWaterfall, ServiceTopology, JSONInspector, EventTimeline, MessageInspector and AlertRuleEditor. These components share the existing Theme wrapper and stylesheet.

- Model time ranges as half-open UTC millisecond intervals. Supply IANA time zones for display. Encode and restore ranges through `@noxfabric/ui/models`.
- ServiceTopology marks a service as degraded from 1% failures and as unhealthy from 5%. Set `health` on a service to decide it yourself.
- Use null for missing observations. The chart groups series by unit, and alerts evaluate ordered samples.
- Keep log subscriptions stable and return cleanup. Supply unique IDs, sanitized log messages and safe headers. Use a synchronous JSON redactor for payloads, responses and span metadata. Never deliver secrets to browser clients.
- For replay, return a confirmed attempt with a unique ID, request ID, response, payload, HTTP code, timestamp and duration. Reject failures and persist confirmed results in your host.

[Observability examples](https://ui.noxfabric.com/#TimeRangePicker) · [Trace investigation](https://ui.noxfabric.com/#ServiceTopology)

## Charts

ChartPanel and MetricsExplorer draw bars, lines or areas. All of these props are optional, and the defaults are the ones of 0.5.0:

| Prop | Default | Use |
| --- | --- | --- |
| `mode` | `"bar"` | `"line"` shows a trend and leaves gaps for missing values. `"area"` fills it down to zero |
| `stacked` | `false` | Bars of one period on top of each other. Negative values go below zero |
| `buckets` | `24` | Equal parts of the range |
| `granularity` | None | `"minute"`, `"hour"`, `"day"`, `"week"` or `"month"` in the zone of the range. It replaces `buckets` |
| `timeFormat` | From `granularity` | `"time"`, `"date-time"`, `"date"` or `"month"`. Equal buckets show the exact time |
| `completeThrough` | None | Marks buckets that end later as partial |
| `spans` | None | Labels periods, such as estimated values |
| `differentiate` | `true` | A pattern, or a dash and marker, for every series after the first |
| `legend` | `"top"` | `"bottom"` or `"none"` |
| `height` | `150` | Height of the plot in pixels |
| `isLoading` | `false` | A placeholder until there are values. A refresh keeps the old ones |

- **Granularity.** A local day has 23 or 25 hours when the clocks change, and weeks start on Monday. Buckets that the range cuts off are marked as partial. When the comparison period is longer or shorter, the missing days read "Outside this period". `timeBuckets` in the models returns the same windows for your queries.
- **Value formats.** Set `format` on a series: `{ type: "currency", currency: "USD" }`, `{ type: "number", unit: "megabyte" }` or `{ type: "percent", scale: "ratio" }`. DataTable columns take the same formats.
- **Percent.** `scale` is required, because 0.42 and 42 can both mean 42%. Use `"ratio"` for shares of one and `"points"` for shares of a hundred.
- **Exact values.** Hover, tap or focus the plot for the values of one bucket, and move with the arrow keys. Escape hides them. The table has every value. The unformatted number is in the title of each table cell. Hiding the legend does not hide them.
- **Stable series.** Colors follow the position of a series. Set `slot` to keep one when you filter the list yourself.

## Cost and usage

```tsx
<UsageMeter
  label="API requests"
  used={8420}
  limit={10000}
  unit="requests"
  thresholds={[{ at: 0.8 }, { at: 0.95, status: 'danger' }]}
  resetPeriod="month"
  resetsAt="2027-01-01T00:00:00Z"
/>
```

- **Limits.** `limit` is a number, `"unlimited"`, or null when it is not known. `used` can be null too. These states have text and no bar. Thresholds are shares of the limit.
- **Alerts.** QuotaAlerts takes the same quotas and shows the ones past a threshold. It does not send notifications or store dismissals.
- **Costs.** CostExplorer takes `entries` for the period and its comparison, in one currency. Credits are negative, and `estimated` marks amounts that can still change. `completeThrough` marks the days whose costs have not all arrived.
- **Periods.** Pass `periods` for a menu, and load the entries and the `range` in `onPeriodChange`. The host decides where a billing period starts. For free ranges, put TimeRangePicker next to it.
- **Exports.** `onExport` receives plain rows with charges, credits, estimates and partial buckets. `costCsv` from `@noxfabric/ui/models` turns them into CSV with unformatted amounts and UTC times. Check the permission again where you create the file.
- **Models.** `summarizeUsage` and `summarizeCosts` return the same numbers without rendering, for server code and your own views.

The Next.js examples are at `/costs` and `/costs-classic`.

## Service announcements

ServiceAnnouncements shows incidents and planned maintenance above the content of a console. Your app loads the announcements and saves what each user dismissed:

```tsx
<ServiceAnnouncements
  announcements={[...globalFeed, ...regionalFeed]}
  dismissals={dismissals}
  onDismiss={async (dismissal) => {
    await saveDismissal(dismissal)
    setDismissals((saved) => [...saved, dismissal])
  }}
  onExpire={deleteDismissals}
  error={refreshFailed && 'Service status could not be refreshed.'}
  onRetry={refresh}
/>
```

- **Copies.** Announcements with the same `id` become one banner. The latest `updatedAt` wins. Copies of the same update add up their services and regions, and the more severe copy supplies the rest.
- **Dismissals.** A dismissal holds the `id` and `severity`. It hides the banner until the severity changes, up or down. `onExpire` then returns the dismissals to delete. Without it, a return to the old severity hides the banner again. When `onDismiss` rejects, the banner stays and shows an error.
- **Times.** Pass epoch milliseconds or ISO times with a zone. They show in UTC, or in the `timeZone` of [LocaleProvider](#localization), with the zone beside them. A maintenance window without a valid time reads "To be confirmed".
- **Announcements to screen readers.** Banners that are there at first are read in place. New ones, and changes of severity or state, are announced politely. Keep the component mounted while there is nothing to show.

`mergeAnnouncements` and `applyDismissals` from `@noxfabric/ui/models` apply the same rules without the banners, for example on a server or for a count.

## Session expiry and sign-in

SessionGuard warns before a session ends and asks people to sign in again, while the page and its forms stay as they are. Your app owns the session, the requests and the sign-in:

```tsx
<Theme>
  <SessionGuard
    session={session} // { status: 'active', expiresAt: '2026-12-28T14:30:00Z' }
    account={user.email}
    dirty={form.isDirty}
    onRenew={async () => setSession(await extendSession())}
    onSignIn={async () => setSession(await signInWithPopup())}
    onSignOut={signOut}
    onExpire={async () => setSession(await loadSession())}
  />
  <Console />
</Theme>
```

| `status`           | When to set it                                                                 | What people see                                                 |
| ------------------ | ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `active`           | The session works. Add `expiresAt` when you know it                            | A banner during the last `warnBefore` milliseconds, 5 minutes by default |
| `reauthentication` | An action needs a recent sign-in. Add a `reason`                               | A dialog. `onCancelReauthentication` drops the action           |
| `expired`          | The server rejects the session. It also applies on its own after `expiresAt`   | A dialog, then a banner after Not now                           |
| `signed-out`       | The session was ended, for example from another tab                            | The same                                                        |

- **Work is kept.** The prompts lie over the page and never unmount it. Keep the console mounted while the session is expired, and hold back requests until it is active. Not now closes the dialog, so people can still copy what they wrote.
- **Nothing is stored.** SessionGuard writes nothing to the browser and receives no form values or tokens. `dirty` only adds a sentence. Do not save sensitive drafts yourself to survive a sign-in. Use UnsavedChangesGuard to warn before the page is left.
- **Sign-in.** `onSignIn` runs your own flow, such as a popup or a passkey. Reject when it fails or the person closes it. With `signInHref`, a link opens your sign-in page in a new tab. Check the session again when the window gets the focus back.
- **The same person.** Before you set `active` again, check that the same account signed in. Otherwise reload, so that nobody continues with the data of someone else.
- **Renewal.** Set the new `expiresAt` before `onRenew` resolves. Without `onRenew`, the warning offers the sign-in instead. Choose a `warnBefore` that is shorter than the session. `expiresAt` is compared with the clock of the device, so if that can be wrong, add the remaining lifetime from the server to `Date.now()`.
- **Screen readers.** The warning is announced once for each expiry, and its countdown never. The warning is a dialog when another modal is open, because a banner below it could not be reached.

`sessionPhase(session, Date.now())` from `@noxfabric/ui/models` applies the same rules, for example to pause polling. The Next.js examples are at `/session` and `/session-classic`.

## Dashboards

DashboardBuilder arranges widgets in a grid, and lets people change and save the layout. Your app owns the data, the filters and the place where layouts are stored:

```tsx
<DashboardBuilder
  title="Production overview"
  filters={filters} // { region: 'eu-west', period: 'day' }
  filterControls={<DashboardFilters value={filters} onChange={setFilters} />}
  widgets={[
    {
      id: 'traffic',
      title: 'Traffic',
      sizes: { wide: { width: 6, height: 3 } },
      render: (filters) => <TrafficChart filters={filters} />,
    },
    {
      id: 'errors',
      title: 'Failed requests',
      isLoading: errors.isLoading,
      error: errors.failed && 'The error rate could not be loaded.',
      onRetry: errors.reload,
      render: () => <Metric label="Last 24 hours" value={errors.rate} />,
    },
  ]}
  layout={layout}
  onSave={async (next) => setLayout(await saveLayout(next))}
/>
```

| Width of the dashboard | Columns | Widget width | Without a size in `sizes`                      |
| ---------------------- | ------- | ------------ | ---------------------------------------------- |
| `wide`, from 800px     | 12      | 3 to 12      | 4 columns and 2 rows                           |
| `medium`, from 480px   | 6       | 2 to 6       | Half of the wide columns                       |
| `narrow`               | 2       | 1 or 2       | 1 column for 3 wide columns, and 2 for more    |

- **Layouts.** Each width has its own order and sizes. Hidden widgets are hidden at every width. The order is also the reading and focus order, so there are no free coordinates. Heights go from 1 to 6 rows and are a minimum, so long content makes a row taller.
- **Editing.** Without `onSave`, the dashboard is read-only. Buttons and lists do everything that dragging does. "Layout for" edits the layout of smaller screens from a large one. Escape cancels a drag.
- **Saving.** Store the value of `onSave` as JSON and set `layout` before the promise resolves. Reject to keep the changes and show an error. `onDirtyChange` tells you about unsaved changes, for example for UnsavedChangesGuard.
- **Versions.** `version` is the format of the data. `revision` goes up by one with each save. Accept a save on your server only when `revision` is one more than the stored one, so that two tabs do not overwrite each other. When `layout` changes during editing, people are told that saving replaces it. Keep older revisions to offer them again.
- **Changed widgets.** Widgets that no longer exist are dropped from a saved layout, and new ones go to the end. Broken data or a newer `version` gives the default layout. `readDashboardLayout(saved, widgets)` from `@noxfabric/ui/models` does the same, for example to check a layout on your server.
- **Failures.** An error that a widget throws stays inside it and goes to `onWidgetError`. The widget is tried again when the filters change or with Retry. A widget that suspends shows a placeholder. For a failed request, set `error` and `onRetry`.
- **Filters.** Every widget gets the same `filters` object. Keep `widgets` and `filters` stable between renders, for example with `useMemo`, so that widgets do not draw again while people drag.

The Next.js examples are at `/dashboard` and `/dashboard-classic`.

## Notifications

NotificationCenter lists important updates from your services. Your app loads them and saves what each user has read:

```tsx
<NotificationCenter
  notifications={notifications}
  onReadChange={async (changed, read) => {
    await saveReadState(changed, read)
    const ids = new Set(changed.map(({ id }) => id))
    setNotifications((saved) =>
      saved.map((item) => (ids.has(item.id) ? { ...item, read } : item)),
    )
  }}
  error={refreshFailed && 'Notifications could not be refreshed.'}
  onRetry={refresh}
  footer={<Button onClick={loadOlder}>Load older</Button>}
/>
```

- **Groups.** People group by severity, source or date, and can show only unread ones. `defaultGroupBy` sets the first choice, and `onGroupByChange` lets you store it. Days follow the `timeZone` of [LocaleProvider](#localization), and UTC without one.
- **Read state.** `onReadChange` gets the changed notifications and their new state. Update `read` before the promise resolves. Reject to keep the old state and show an error. Without `onReadChange`, the list has no read controls.
- **Links.** Following a link to an affected resource also marks its notification as read, and does not wait for it. If the link loads a new page, send that request with `keepalive`. Unsafe URLs show as text.
- **Duplicates.** Notifications with the same `id` show once. Copies with the same `occurredAt` are one delivery that arrived twice: it is read when any copy is, and their resources are added up. A copy with a later `occurredAt` means that the event happened again, so it replaces the earlier one and brings its own `read`. Store `occurredAt` with the read state to tell the two apart.
- **Announcements to screen readers.** Notifications that are there at first are read in place. Later unread ones are announced politely, and several at once as a count. Keep the component mounted while there is nothing to show.

For a badge in your navigation, count with the same rules: `mergeNotifications(notifications).filter((item) => !item.read).length` from `@noxfabric/ui/models`. The Next.js examples are at `/notifications` and `/notifications-classic`.

## A mailbox

Inbox shows mail or support messages with folders, a list and a reading panel. Your app loads one page of mail for `query`, and runs every action:

```tsx
<Inbox
  folders={folders}
  mail={page.messages}
  total={page.total}
  query={query}
  onQueryChange={setQuery}
  isLoading={isLoading}
  selected={openId}
  onSelect={setOpenId}
  thread={thread}
  isThreadLoading={isThreadLoading}
  onReadChange={async (ids, read) => {
    await saveReadState(ids, read)
    await reload()
  }}
  onArchive={archive}
  onReply={(message) => setReply(message)}
  replyEditor={reply && <ReplyForm message={reply} onSent={() => setReply(null)} />}
/>
```

- **Actions.** Each callback adds its controls, so leave out what your backend does not support. Pass the new data back before the promise resolves. Reject when nothing changed, or resolve with `{ failed: ids }` when some messages did not. Those stay selected, and people can retry.
- **Space.** The folder column shows from 960px of width. Below 640px, the list and the message take turns. `layout="compact"` never shows the folder column.
- **Safety.** Plain text is shown as text. Sanitize HTML on your server and pass it as `sanitizedHtml`. It is shown in a frame without scripts, forms or access to your page, and images from other servers stay blocked. `remoteImages="ask"` lets people load them.
- **Nothing leaves the browser on its own.** The component sends, stores and downloads nothing. Marking a message as read when it opens is also up to you.

The [mailbox guide](https://github.com/noxfabricai/nf-ui/blob/main/docs/inbox.md) covers the data, a backend connection and security. The Next.js examples are at `/tables/mail` and `/tables-classic/mail`.

## Help beside the page

HelpPanel shows documentation for the current page without leaving it. Wrap the page in it, and keep it mounted while the help is closed:

```tsx
<HelpPanel
  open={open}
  onClose={() => setOpen(false)}
  route={pathname}
  topics={[
    {
      id: 'connect',
      title: 'Connect to a database',
      routes: ['/databases/*'],
      content: <p>Use the pooled address for web apps.</p>,
      sections: [
        {
          id: 'timeouts',
          title: 'Set a statement timeout',
          examples: [{ id: 'role', label: 'Set it for one role', code: "ALTER ROLE app SET statement_timeout = '30s';" }],
          href: 'https://docs.example.com/connect#timeouts',
        },
      ],
      href: 'https://docs.example.com/connect',
    },
  ]}
  fallbackHref="https://docs.example.com"
>
  <DatabasePage />
</HelpPanel>
```

- **Routes.** The topic whose `routes` match `route` most closely is shown. `*` stands for one segment, and `**` at the end for any number of them. When the route changes, the help follows, is announced politely, and leaves the focus where it is. `findHelpTopic(topics, route)` from `@noxfabric/ui/models` tells you whether a page has help.
- **Deep links.** `target={{ topic: 'connect', section: 'timeouts' }}` opens one section. Read it from your URL to make help shareable, and update it in `onTargetChange`. Without `target`, the panel keeps track of related topics itself, until the route changes.
- **Page state.** The page is never remounted. The help sits beside it from 760px of width, and below it in less space. Links to the documentation open in a new tab.
- **Focus.** Opening moves the focus to the topic or section. Escape or Close returns it to the control that opened the help, or to `returnFocusRef`. If that control is gone, the page gets the focus.
- **Unavailable help.** A missing topic or section, a failed request (`error`, `onRetry`) and content that throws are each explained, with a link to the topic's `href` or to `fallbackHref`. Content that suspends shows a placeholder inside the panel.
- **Content.** `content` is rendered as given, so pass only content you trust. `href` values go through `safeHref`.
- **Position.** Set `headerOffset` to the height of a sticky header in your app. Mount fixed elements, such as Toast, outside the panel.

The Next.js examples are at `/help` and `/help-classic`. `/help?topic=connect&section=timeouts` is a deep link.

## Keyboard shortcuts

Describe the shortcuts of your console once. ShortcutKeys runs them, and ShortcutManager lets each person see and change them:

```tsx
const scopes = [
  { id: 'console', label: 'Everywhere' },
  { id: 'logs', label: 'Logs', exclusive: true },
];
const shortcuts = [
  { id: 'create', label: 'Create a deployment', scope: 'console', keys: 'c' },
  { id: 'save', label: 'Save changes', scope: 'console', keys: 'mod+s', allowInText: true },
  { id: 'clear', label: 'Clear the view', scope: 'logs', keys: 'mod+shift+l' },
];

// Once, near the root of your app.
<ShortcutKeys
  shortcuts={shortcuts}
  scopes={scopes}
  currentScope={page}
  preferences={preferences}
  onPress={(id) => actions[id]()}
/>

// On a settings page, or in a dialog.
<ShortcutManager
  shortcuts={shortcuts}
  scopes={scopes}
  preferences={preferences}
  onSave={async (next) => {
    await saveShortcuts(next);
    setPreferences(next);
  }}
/>
```

- **Keys.** `mod` is Command on Apple devices and Ctrl elsewhere. Add `alt` and `shift`, then one key: `mod+shift+k`, `alt+arrowup`, `f2`. Write the character that Shift gives, so `?` and not `shift+/`, and `plus` for the plus sign. Enter, Space, the arrows and similar keys need `mod` or `alt`, and Tab and Escape cannot be used, so the keyboard keeps working. Keys that are not valid count as no keys.
- **Scopes.** Shortcuts work everywhere unless their scope is `exclusive`. An exclusive scope works only while it is the `currentScope`, so two pages can use the same keys.
- **Conflicts.** When people press keys that another shortcut uses at the same time, they choose to move them or press others. Conflicts that come from a new version of your app are shown in the list. Until they are solved, a fixed shortcut goes first, then one whose keys the person chose, then the order of `shortcuts`.
- **Typing.** Nothing runs while the focus is in a text field, a select or editable content, unless a shortcut has `allowInText` and its keys include `mod`. Nothing runs during text composition, while a modal is open, or when another handler has called `preventDefault`.
- **Fixed shortcuts.** Set `fixed` for keys that other code handles, such as those of CommandPalette. They are listed and protected from conflicts. ShortcutKeys does not run them, and they cannot be turned off here.
- **Preferences.** `onSave` gets plain JSON with only the changes, so a new default reaches everyone who kept the old one. Reject to keep the old keys and show an error. When the saved preferences cannot be loaded, set `error`, and nothing can be changed or overwritten.
- **Browser keys.** People cannot choose keys that browsers keep, such as Ctrl+T, or that copying, undoing and zooming need. Your own defaults are not checked for this.
- **Showing keys elsewhere.** `resolveShortcuts(shortcuts, preferences)` from `@noxfabric/ui/models` gives the keys in use, for menus and tooltips.

Keys are written for the device of the reader once the page has started. Set `platform` to choose it yourself. The Next.js examples are at `/shortcuts` and `/shortcuts-classic`.

## Resource lifecycle

Version 0.4 adds ResourceWizard, KeyValueEditor, ConfigurationEditor, DiffViewer, ChangePreview, DeploymentManager, DeleteDialog, UnsavedChangesGuard, DependencyGraph and RulesEditor. Data, evaluation and every mutation stay in your host.

YAML mode is optional. Install `yaml` and pass the codec:

```tsx
import { ConfigurationEditor } from '@noxfabric/ui'
import { yamlCodec } from '@noxfabric/ui/yaml'
```

Masking hides values from the screen and copied diffs. Never send secrets to browser clients, and validate and authorize every change on the server.

[Lifecycle examples](https://ui.noxfabric.com/#ResourceWizard)

## Identity and governance

The role editor submits explicit edits with the source revision. The access inspector shows decisions supplied by your application. Use `PolicyEditor` with your schema validator and authorize every write in the backend.

Pass sanitized records to `AuditLogExplorer` and `ApprovalPanel`. Export requires a host callback and permission. Keep credential values out of metadata, logs, and exports. Supply values only through the API key creation, rotation, and secret reveal callbacks.

Use `PageOutline` with unique target IDs and depth starting at zero. Set scroll margins on the target headings for the sticky header. The outline appears on screens 1200px and wider.

## Functions without React

`@noxfabric/ui/models` has the functions that an app calls outside a component, for example on a server. They use no React and no browser API. The types of their data are exported beside them.

| Function | Use |
| --- | --- |
| `parseFilter(text, fields)` | Turns the query of FilterBuilder into a tree that a server can translate. It throws an error that people can read |
| `matchFilter(filter, row, fields)` | Whether a record matches such a tree |
| `encodeView(view)`, `decodeView(search, defaults)` | A view of SavedViews as URL parameters, and back |
| `encodeTimeRange(range)`, `decodeTimeRange(search)` | A time range as URL parameters, and back |
| `timeBuckets(window, granularity, zone)` | The windows of a chart, for your queries |
| `aggregateSamples(points, range, buckets, method)` | One value for each bucket, as in ChartPanel |
| `readAuditFilters(search, prefix?)` | The filters that AuditLogExplorer keeps in the URL |
| `safeHref(url)` | The URL when it cannot run code, and undefined otherwise |
| `summarizeUsage(quota)` | The state and the shares of a quota, as in UsageMeter |
| `summarizeCosts(entries, query)`, `costCsv(rows, currency)` | The totals of CostExplorer, and its rows as CSV |
| `mergeAnnouncements(announcements)`, `applyDismissals(announcements, dismissals)` | The banners that ServiceAnnouncements shows |
| `mergeNotifications(notifications)` | The list of NotificationCenter, for a badge with the same count |
| `sessionPhase(session, now, warnBefore?)` | The phase that SessionGuard shows |
| `readDashboardLayout(saved, widgets)` | A saved layout that fits the widgets of today |
| `findHelpTopic(topics, route)` | The topic that HelpPanel opens for a route |
| `resolveShortcuts(shortcuts, preferences)` | The keys in use, for menus and tooltips |

## Versioning

Exports, props, the tokens in `components.json` and catalog fields are public API. Class names are not. Only a major release breaks the public API. Message keys can also change in a minor release, and text for a key that is gone is ignored. The [versioning policy](https://github.com/noxfabricai/nf-ui/blob/main/docs/versioning.md) covers deprecations, defaults, cascade layers and accessibility corrections, and [Upgrade to 1.0](https://github.com/noxfabricai/nf-ui/blob/main/docs/upgrade-1.0.md) has the steps from 0.10.

See [Content Security Policy](https://github.com/noxfabricai/nf-ui/blob/main/docs/content-security-policy.md) for deployment guidance and fallbacks for dynamic layouts.

## Styling parts and cascade layers

Every component accepts `className`, `style`, `id`, `testId`, ARIA attributes and
data attributes, and puts them on its root element. `testId` sets `data-testid`.

```tsx
<BudgetManager
  {...budget}
  className="billing-card"
  testId="team-budget"
  aria-describedby="budget-note"
/>
```

The component keeps its own role, state attributes and handlers. It stays busy
while it loads, for example, even when you pass `aria-busy`. An `aria-label` of
yours replaces the default name. The `RootProps` type lists what you can pass.

Two components have no root element. LocaleProvider renders only its children, and
ShortcutKeys renders nothing.

- **Checkbox and Switch** put these attributes on the input, so that a label or a
  test finds the control. The box around the input and its label is the `choice`
  part.
- **CommandPalette** puts them on the button that opens it.
- **HelpPanel** puts them on the element around your page and the help.

Components that are one native element, or a thin layer over one, also accept its
other attributes and event handlers. Theme, Button, Panel, TextInput, TextArea,
Select, Checkbox, Switch and RadioGroup forward refs.

### Parts

Each root has a stable `data-nf-part` for your CSS. It is the name of the component
in lower case with hyphens, such as `cost-explorer` for CostExplorer. These
components differ or have more parts:

| Component | Stable `data-nf-part` values, root first |
| --- | --- |
| Panel | `panel`, `panel-header`, `panel-footer` |
| BudgetManager, InvoiceExplorer, NotificationCenter, PricingCalculator, QuotaManager, ShortcutManager | `panel`, `panel-header` |
| ConfirmDialog, DeleteDialog, UnsavedChangesGuard | `dialog` |
| CopyButton | `button` |
| CommandPalette | `button`, `command-palette` |
| Checkbox, Switch | `checkbox` or `switch`, `choice` |
| DataTable | `data-table`, `data-table-scroll` |
| DashboardBuilder | `dashboard`, `dashboard-grid` |

A component built on Panel, Dialog or Button keeps that name, so one rule styles
all of them. Use `className` to style one of them alone.

The catalog and the SDK list the parts in the `styling` entry of each component,
and the exceptions under `root`.

### Cascade layers

For a layered app, import `styles.layer.css` in place of `styles.css`. For
example, declare the following order ahead of your CSS imports so host
components and utilities can override library defaults.

```css
@layer theme, base, nf-ui, components, utilities;
@import "@noxfabric/ui/styles.layer.css";

@layer components {
  [data-nf-part="panel"] {
    border-radius: 12px;
  }
}
```
