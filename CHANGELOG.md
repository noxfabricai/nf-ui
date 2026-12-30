# Changelog

`@noxfabric/ui`, `@noxfabric/ui-sdk` and `@noxfabric/cli` share one version, and this file covers all three. The [versioning policy](docs/versioning.md) says what an upgrade can change.

## Unreleased

### Fixed

- **DataTable** with an empty value no longer makes the page scroll sideways on narrow screens, or adds blank space below a long table. The other tables that scroll in their own area, the folder list of **Inbox** and the widgets of **DashboardBuilder** had the same problem. [#218](https://github.com/noxfabricai/nf-ui/issues/218)

## 1.0.0

2026-12-30 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v1.0.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/10)

### Breaking changes

**Follow [Upgrade to 1.0](docs/upgrade-1.0.md).** It lists every old and new name.

- **Props, options and types** follow [one set of naming rules](CONVENTIONS.md). The old names are gone, without aliases. What the components do has not changed. [#173](https://github.com/noxfabricai/nf-ui/issues/173), [#174](https://github.com/noxfabricai/nf-ui/issues/174), [#175](https://github.com/noxfabricai/nf-ui/issues/175)
- **`@noxfabric/ui/models`** exports the 20 functions that apps call. 21 helpers of single components are internal now. [#177](https://github.com/noxfabricai/nf-ui/issues/177)
- **Message keys** that no longer show are gone: `hideTable` in ChartPanel, `invalid` in AlertRuleEditor, `services` in ServiceTopology, `newView` and `apply` in SavedViews, and `incomplete` in ApiKeyManager. [#176](https://github.com/noxfabricai/nf-ui/issues/176)

### Added

- **Types of public props** can be imported: `BulkAction`, `ConfigDocument`, `EnvironmentChoice`, `HeadingLevel`, `InboxActionResult`, `PayloadRedactor` and `ResourcePage`. [#175](https://github.com/noxfabricai/nf-ui/issues/175)

### Changed

- **Supported browsers** are stated: Chrome and Edge 120, Firefox 121, Safari 16.4, and later versions. CI now runs the browser tests in Firefox too. [#178](https://github.com/noxfabricai/nf-ui/issues/178)
- **Versioning policy.** After 1.0, only a major release breaks the public API. Message keys can also change in a minor release. [#177](https://github.com/noxfabricai/nf-ui/issues/177)
- **Registry items** link their component in `meta.reference` at `https://ui.noxfabric.com/reference.html`. The README files, the CLI, the catalog and the templates use the new address of the site too. The old address redirects. [#180](https://github.com/noxfabricai/nf-ui/issues/180)
- **npm packages** have the site as their homepage, and keywords. [#180](https://github.com/noxfabricai/nf-ui/issues/180)
- **Website.** The theme you choose stays after a reload and applies to the home page and the reference. The pages have icons, a preview image for shared links and a sitemap. The home page shows the newest components. [#179](https://github.com/noxfabricai/nf-ui/issues/179) [#181](https://github.com/noxfabricai/nf-ui/issues/181)
- **Starters and templates.** All eleven install `@noxfabric/ui@0.10.0`. The Vite starter was on 0.6.0 and the others on 0.7.0. The Collection Explorer has its saved views in a menu beside the filter, and the provisioning wizard gives the reason for a failed creation in one message. A project that you copied earlier does not change. [#182](https://github.com/noxfabricai/nf-ui/issues/182)

### Fixed

- **LiveLogViewer, ResourceWizard, BudgetManager, QuotaManager, InvoiceExplorer** and the other components that disable or remove the button in use keep the keyboard focus on slow computers too. After Reconnect in LiveLogViewer, for example, the focus could be lost instead of moving to Pause. [#169](https://github.com/noxfabricai/nf-ui/issues/169)
- **LinkButton** has the same height as Button in an app without a CSS reset. It was 2px taller. The page links of Pagination had the same problem. [#170](https://github.com/noxfabricai/nf-ui/issues/170)
- **LiveLogViewer** records can be selected and copied in Firefox 121. [#178](https://github.com/noxfabricai/nf-ui/issues/178)
- **Starters.** The Next.js and Vite starters have a `.gitignore`, so a copy does not commit `node_modules`, build output or `*.local` files. [#182](https://github.com/noxfabricai/nf-ui/issues/182)

### Accessibility corrections

- **Dialogs and ResourcePicker** also keep the focus in browsers that drop it as soon as a button is disabled, such as Chrome 120. It returns to the confirm button after a failed action, and moves to the other button on the first and last page. [#178](https://github.com/noxfabricai/nf-ui/issues/178)

## 0.10.0

2026-12-30 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.10.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/9)

Props and callbacks from 0.9.0 keep working. Some English text and accessible names changed, see below.

### Added

- **Dialog** accepts `initialFocusRef` for the control that gets the focus on opening. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **ConfirmDialog** accepts `submitOnEnter`, so that Enter in a field confirms, and `errorMessage` can be a function of the error. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **ChartPanel and MetricsExplorer** accept `isLoading`, and have a designed empty state. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **ServiceTopology** marks degraded and unhealthy services, from 1% and 5% failures. Set `health` on a service to decide it yourself. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **ScopePicker** shows a `description` for each scope and lists scopes with the same `group` together. It also shows how many are selected, and selects all of them at once. ApiKeyManager accepts the same scopes. `ScopeChoice` is a new type. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **SplitPanel** accepts `title`, which names the detail pane in its header. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **BulkActionBar** actions accept `destructive`, for actions that delete or stop something. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **Inbox** is a new component: a mailbox with folders, labels, search, filters, bulk actions and a reading panel for conversations. Your app loads the mail and runs every action. Formatted mail opens in a sandboxed frame without scripts, and images from other servers are blocked. See the [mailbox guide](docs/inbox.md). [#164](https://github.com/noxfabricai/nf-ui/issues/164)

### Changed

- **DeleteDialog** says how many resources depend on the one to delete and lists them in a bordered, scrolling list. The name to type is in monospace and can be copied, and Enter confirms once it matches. The confirm button is named "Delete api" instead of "Delete resource". When `onDelete` rejects with an Error, the dialog shows its message, so make it one that people can act on. A failed `reauthenticate` has its own message. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **UnsavedChangesGuard** has Discard apart from the safe actions. The focus starts on Cancel. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **ChangePreview** shows one summary in place of four boxes, aligns the changed resources in columns, and keeps the review checkbox beside the button that applies. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **DeploymentManager** has three sections, for the current revision, the stages and the recovery. A failed stage is marked in its row, with its operation link. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **DiffViewer** shows the old and new version of a line side by side and marks the part that changed. It counts them as one change. Below 560px it shows them inline. The previous and next buttons are icons with the same names. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **ApprovalPanel** shows the approval progress, the decisions as a timeline, and why Approve and Reject are not available without a reason. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **Dialogs** have a larger title, and a stronger backdrop, border and shadow in the dark theme. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **Progress bars** in these components use the colors of the theme instead of those of the browser. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **Timestamps** in ApprovalPanel, AuditLogExplorer, ApiKeyManager and SecretManager are formatted in UTC when LocaleProvider sets no `timeZone`. They were shown as the ISO text, which is now in the title. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **TimeRangePicker** is a button that shows the period and opens a panel. The period is a group of radio buttons instead of a menu, and the start and end fields appear only for an absolute period. An error is shown under the field to correct. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **ChartPanel** shows the values in a tooltip on hover, tap and focus. It replaces the slider and the text under the plot, and the arrow keys work as before. The axis has more ticks with round values, and the comparison period is drawn behind the current one. Times of equal buckets read "Mar 8, 2026, 06:00". One "Show table" button covers all units. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **MetricsExplorer** has its filters in the header of the chart. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **AlertRuleEditor** groups the condition, the window and the notification, shows the sample evaluation on a timeline, and names the problem under each field. Enter saves. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **ServiceTopology** no longer repeats the services as buttons under the graph. Select them in the graph. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **DependencyGraph** fits the panel by default and runs down when it is narrow. "Reset zoom" returns to this size. Lines of a cycle are dashed and stay inside the canvas, and a legend explains the marks. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **New message keys** to translate are also in TimeRangePicker, ChartPanel, AlertRuleEditor, ServiceTopology and DependencyGraph. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **ResourceWizard** shows which steps are done, current and not started. Back is on the left, and Save draft and Continue are on the right. Enter in a field continues. The review shows Yes or No in place of true or false. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **ConfigurationEditor** has one control for Form, JSON and YAML, with the status at its right. The code view has line numbers and marks the line with the error. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **KeyValueEditor** has column headers, icon buttons with tooltips and an empty state. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **RulesEditor** reads as "If" conditions, "Then" action, and shows nested groups with a line. The sample and the result have labels, and the result names the rules that match. FilterBuilder shows groups of conditions in the same way. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **PolicyEditor** edits actions and resources as separate values instead of comma text. An empty field has its own error, and a JSON syntax error marks its line. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **NetworkAllowlistEditor** has a hint and line numbers, and says which lines are not valid. The preview lists each range as added, unchanged, removed or with its error. It now also appears when a range is not valid, and Confirm is not available then. The field is labelled "Network ranges". [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **LiveLogViewer** aligns the time, level and message in columns and colors the usual level names. A badge shows Live, Paused or Disconnected. The counts of dropped records and reconnects appear only when there are any. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **LiveLogViewer** with more than 500 records on view has only the ones it needs on the page: those near the visible area, around the focus and in the selected text, and the first and last. Showing 10,000 records takes a fraction of the time. The find command of the browser and tests that count rows see only the records on the page, so use the search of the viewer. Up to 500 records, which is the default `capacity`, all are on the page as before. The new messages `records` and `goTo` lead screen readers to the others. [#134](https://github.com/noxfabricai/nf-ui/issues/134)
- **TraceWaterfall** has round times on its ruler, with lines through the rows at the same places. Lines show the nesting in place of arrows, and the details of the selected span have their own section. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **JSONInspector** shows keys without brackets and quotes, and colors keys and values by type. Copy path and Copy value are icons on the selected row with the same names, and the path itself is no longer shown. Enter in the search goes to the next match and Shift+Enter to the previous one. Previous and next are icons with the same names. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **EventTimeline** joins the events of a group with a line. The header of a group shows its number of events, and the payload has the name of its event. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **MessageInspector** has tabs in place of the buttons for Overview, Headers, Payload and Webhooks. Tests that find them by role need `tab` instead of `button`. The arrow keys move between them. The columns line up, and the payload has one frame less. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **Messages** to translate are new in LiveLogViewer, TraceWaterfall, EventTimeline and MessageInspector. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **More new message keys** are in all seven components. `added` and `removed` of NetworkAllowlistEditor now receive a number of ranges in `{ranges}`, and `normalized` receives one range. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **DataTable** has icons for the sort order and for pinning. The pin and the resize handle show when the pointer or the focus is on the header, and always on touch screens. The virtual scrolling button is in the toolbar. Loading without rows shows placeholder rows, and an error or the empty message takes the place of the rows. During a refresh the rows stay in view, with a line above them. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **FilterBuilder** has one control for Query and Visual, a visible label, help with the syntax, and errors under the field. The filters in `query` show as chips, and removing one calls `onApply`. Enter also applies in the visual mode. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **SavedViews** is a button that opens a menu with the views, in place of a select, a field and buttons. It marks the view in use, and asks before it removes one. The name is only checked on saving. Put it in the toolbar of the collection instead of a dialog. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **ComparisonTable** highlights values that differ from most of their row, shows Unknown and Absent as muted, and keeps the header and the first column in view. It says when there are no differences. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **BulkActionBar** shows the number of selected records as text, with a button to select all that match. Clear selection is apart from the actions, and Cancel comes before Confirm. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **SplitPanel** has a handle on the divider, and a header with a title and the close button above the detail. Home and End also resize it. The panes are now side by side from 640px instead of 760px. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **New message keys** to translate are also in FilterBuilder, SavedViews, ComparisonTable, BulkActionBar and SplitPanel. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **PermissionsMatrix** has a legend, keeps the header and the resources in view, and shows the source of an inherited grant beside it, so every row has the same height. Editable cells look like the read-only ones until people point at them or focus them. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **RoleEditor** has sections for the permissions and the bulk edit, and one footer. Review changes makes room for Save changes once the changes are listed. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **EffectiveAccessInspector** starts with the decision and then lists the denies and the grants apart, beginning with the ones that match the decision. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **ApiKeyManager** creates a key in a dialog that "Create an API key" opens, with an error under each field. Tests that fill in the form need to open it first. The Rotate and Revoke buttons stay in view, and the value of a new key can be copied. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **SecretManager** shows a revealed value in its row instead of a dialog, with buttons to copy and hide it. Escape also hides it. One value is shown at a time. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **AuditLogExplorer** has its filters in a grid with Clear and Apply together, and an empty state. The details of an event open below the table and can be closed. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **Dates without a time** in these components are formatted, such as "Jan 31, 2026". The names of outcomes, rotation states and secret health start with a capital letter. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **New message keys** to translate are also in PermissionsMatrix, EffectiveAccessInspector, ApiKeyManager, SecretManager and AuditLogExplorer. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **New message keys** to translate are in ChangePreview, DeploymentManager, DeleteDialog and ApprovalPanel. The `description` of DeleteDialog also receives `{resource}`. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **Navigation** marks only the active item, with a bar at its start, and shows nested items with a line. "Pinned and recent" has a chevron, and each pinned page can be unpinned there. The active page is no longer in the recent list. [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **ScopeSwitcher** reads as a path of menus, with the label above each one. The labels start with a capital letter. [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **CommandPalette** has a search icon and placeholder, rows in place of full-width buttons, and hints for the keys. The first result is highlighted, because Enter runs it. Destructive commands say that they ask to confirm. A small button closes the palette, and it is still named "Close". [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **ResourcePicker** has full-width rows with the scope at the end, and shows the page and the number of selected resources. Loading keeps the height of the list. Radio buttons are one group, so the arrow keys move between them. [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **ResourceTree** has chevrons and lines for the levels, and the selection fills the whole row. Loading, empty and failed branches are marked beside their name. [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **OperationsCenter** lists all operations in one panel with aligned columns. The state is a badge that starts with a capital letter, and the progress bar uses the accent color. [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **PageOutline** wraps long names between their words, such as Service and Announcements. [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **New message keys** to translate are also in Navigation, ScopeSwitcher, CommandPalette, ResourcePicker and OperationsCenter. [#75](https://github.com/noxfabricai/nf-ui/issues/75)
- **QuotaManager and BudgetManager** have their button on the right in a footer, as the primary action, with the result above it. The increase requests are a list with lines instead of bullets, and the budget figures are in columns. [#70](https://github.com/noxfabricai/nf-ui/issues/70)
- **InvoiceExplorer and DependencyGraph** use the chevron of nf-ui in place of the arrow of the browser, and the text view of DependencyGraph has a line between resources instead of bullets. [#70](https://github.com/noxfabricai/nf-ui/issues/70)
- **PricingCalculator** shows the charges in columns, and its times read "Dec 20, 2026, 00:00 UTC", as in the other components. [#70](https://github.com/noxfabricai/nf-ui/issues/70)
- **Website.** The [home page](https://noxfabricai.github.io/nf-ui/) now shows what the components do, with a walkthrough of a failed webhook. The component reference moved to [`reference.html`](https://noxfabricai.github.io/nf-ui/reference.html), and old links to its sections still work. The packages do not change. [#153](https://github.com/noxfabricai/nf-ui/issues/153)

### Accessibility corrections

- **QuotaManager, BudgetManager and InvoiceExplorer** keep the focus after a request, when the field or button in use was disabled. A rejected form moves the focus to the first field with an error. [#70](https://github.com/noxfabricai/nf-ui/issues/70)
- **ResourceWizard** moves the focus to the new step, or to the first field with an error. **PolicyEditor** keeps the focus in the editor when a statement is removed, and moves it to an empty field. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **ChangePreview and ApprovalPanel** keep the focus when the button in use is disabled or removed after a failed or finished request. [#72](https://github.com/noxfabricai/nf-ui/issues/72)
- **AlertRuleEditor** links each error to its field and moves the focus to the first one. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **MessageInspector** exposes its views as tabs. It keeps the focus when a replay starts, is confirmed or canceled, and on Inspect payload. **LiveLogViewer** keeps the focus after Reconnect. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **BulkActionBar** keeps the focus when a step replaces its buttons, and reads out the number of selected records. **FilterBuilder** links its error to the field. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **ApiKeyManager** links each error to its field and moves the focus to the first one. **RoleEditor** moves the focus to the listed changes, and keeps it after saving. **SecretManager** and **AuditLogExplorer** return it to the button that showed the value or the details. [#76](https://github.com/noxfabricai/nf-ui/issues/76)
- **ScopeSwitcher** keeps the focus on the menu while a change is checked. **CommandPalette** moves it to Cancel when a command asks to confirm, and back to the search field after it. **ResourcePicker** keeps it on a button that works when the first or last page is reached, and **OperationsCenter** when Cancel and Retry replace each other. [#75](https://github.com/noxfabricai/nf-ui/issues/75)

### Deprecated

- **Messages.** `invalid` in AlertRuleEditor and `services` in ServiceTopology are no longer shown. [#77](https://github.com/noxfabricai/nf-ui/issues/77)
- **More messages.** `newView` and `apply` in SavedViews are no longer shown. [#74](https://github.com/noxfabricai/nf-ui/issues/74)
- **Another message.** `incomplete` in ApiKeyManager is no longer shown. Each field has its own message. [#76](https://github.com/noxfabricai/nf-ui/issues/76)

### Fixed

- **MessageInspector** without `urlKey` or `tab` stayed on Payload after an event was selected, and its other tabs did nothing. All tabs now work. An app that sets `tab` only for this reason can remove it. [#78](https://github.com/noxfabricai/nf-ui/issues/78)
- **ConfigurationEditor** reported the last line for some JSON syntax errors in Chrome and Firefox. It now reports the line and column of the error in every browser. [#73](https://github.com/noxfabricai/nf-ui/issues/73)
- **ChartPanel** legends no longer look like keyboard keys. [#77](https://github.com/noxfabricai/nf-ui/issues/77)

## 0.9.0

2026-12-29 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.9.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/8)

Props and callbacks from 0.8.0 keep working.

### Added

- **Benchmarks.** The docs show how long the data components take to render and to respond at documented data sizes. `npm run bench` repeats the measurements. [#65](https://github.com/noxfabricai/nf-ui/issues/65)
- **Root attributes.** Every component with a root element accepts `className`, `style`, `id`, `testId`, ARIA attributes and data attributes, and has a stable `data-nf-part` name. The catalog lists the parts of each component and the two components without a root. `RootProps` is a new type. [#111](https://github.com/noxfabricai/nf-ui/issues/111)
- **Accessibility audit.** CI checks every component against the automated WCAG 2.2 A and AA rules of axe in both themes and densities, and checks that Tab reaches every control. [Accessibility](docs/accessibility.md) lists what was tested, how, and the known gaps. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **shadcn registry.** Every component can be copied into an app with `npx shadcn add @nf-ui/<name>`, together with the files, the stylesheet and the theme variables it needs. It also works through the shadcn MCP server. [#62](https://github.com/noxfabricai/nf-ui/issues/62)
- **Playgrounds.** The docs open with live playgrounds for LiveLogViewer, TraceWaterfall and DiffViewer. Change the data, theme and density, then copy the code. [#63](https://github.com/noxfabricai/nf-ui/issues/63)
- **Setup command.** `npx @noxfabric/cli init` shows the NF-UI banner, installs `@noxfabric/ui` with the package manager of the project, and prints the next steps. The package itself still installs without a script. [#124](https://github.com/noxfabricai/nf-ui/issues/124)
- **Bundle sizes.** The docs show what each component, each helper and the stylesheet add to an app. CI fails when one grows past its budget. [#64](https://github.com/noxfabricai/nf-ui/issues/64)

### Changed

- **ResourceTree** renders 5,000 rows about twice as fast, and moves the focus between them several times faster. [#65](https://github.com/noxfabricai/nf-ui/issues/65)
- **LiveLogViewer** renders only the new records when a batch arrives. [#65](https://github.com/noxfabricai/nf-ui/issues/65)
- **Smaller imports.** Importing one component no longer brings code and text of unrelated ones. Button is 16% smaller with gzip, and DataTable is 19% smaller. [#64](https://github.com/noxfabricai/nf-ui/issues/64)

### Accessibility corrections

- **DataTable** pin and resize controls are at least 24 by 24 pixels. They were 15 and 8 pixels wide. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **DependencyGraph** includes the visible zoom level in the name of the button that resets it, so that speech input finds it. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **Announcements.** Orca did not read the messages of Toast, NotificationCenter and other components when more content appeared at the same time. They are now in an element with `aria-live="polite"` that has no `status` role. Tests that find a message with `getByRole("status")` need another query, such as its text. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **CommandPalette** announces its search field on opening, and the number of results. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **DataTable** announces a new sort order. The arrow in the header is no longer part of the name of the button. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **LiveLogViewer** announces that it paused when opening a record or scrolling pauses it. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **MetricsExplorer and ChartPanel** no longer announce the inspected values twice. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **ResourceTree** gives the position of each item among its siblings. [#66](https://github.com/noxfabricai/nf-ui/issues/66)
- **TraceWaterfall** includes the start of each span in its name, next to the duration. [#66](https://github.com/noxfabricai/nf-ui/issues/66)

### Fixed

- **PageOutline** no longer logs an SVG error when its items change.
- **NF-UI banner.** The first line of the banner in the CLI lines up with the others.

## 0.8.0

2026-12-28 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.8.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/7)

Props and callbacks from 0.7.0 keep working.

### Added

- **Compatibility checks.** CI installs the packed UI package in a separate React 18.2 consumer and verifies types, server rendering, hydration, forwarded refs and browser interactions for a form, dialog, table and chart. [#112](https://github.com/noxfabricai/nf-ui/issues/112)
- **Contributing.** A contributing guide covers setup, checks and pull requests, and issue forms collect what a bug report or feature request needs. [#68](https://github.com/noxfabricai/nf-ui/issues/68)
- **Templates.** The Next.js App Router starter is a standalone Next.js 16 and React 19 console on the published `@noxfabric/ui@0.7.0`. The server renders the resource list and detail pages. Client islands handle the filters, a create dialog and the theme, which is saved in a cookie so that it does not flash. It has a typed server adapter, synthetic, empty and error fixtures, real links and a Content Security Policy with nonces. [#44](https://github.com/noxfabricai/nf-ui/issues/44)
- **Cloud console dashboard template.** A standalone Vite console with navigation by organization, project, environment and region, usage metrics and quotas, recent activity and incident banners. Each panel loads and fails on its own. [#48](https://github.com/noxfabricai/nf-ui/issues/48)
- **Collection Explorer template.** A standalone browser for any collection, with filters, saved views, actions on a selection or on every match, server pages and a detail panel that links can open. The sample shows an email log. [#50](https://github.com/noxfabricai/nf-ui/issues/50)
- **Message Inspector template.** A standalone inspector with a message search, a delivery timeline, headers, payload search, webhook replay and suppression history. Links open one message, tab or event. [#52](https://github.com/noxfabricai/nf-ui/issues/52)
- **Observability workspace template.** A standalone workspace where metrics, requests, a trace waterfall and live logs share a time range, a service and a correlation ID. Links open one range or one request, and each span links to its logs. [#54](https://github.com/noxfabricai/nf-ui/issues/54)
- **Deployment and rollback console template.** A standalone console with live deployment progress, a comparison of revisions, the services that a change can affect and a rollback that starts after its plan is reviewed. [#59](https://github.com/noxfabricai/nf-ui/issues/59)
- **Topology explorer template.** A standalone explorer where a resource tree, a dependency graph and an inspector share one selection. It can mark everything that a change would affect. [#61](https://github.com/noxfabricai/nf-ui/issues/61)
- **Resource provisioning wizard template.** A standalone wizard for services and databases. Its steps follow the answers, the review shows the settings with an estimated cost, and the creation runs in stages that people can follow and retry. A draft never holds the password. [#56](https://github.com/noxfabricai/nf-ui/issues/56)
- **Identity and access console template.** A standalone console to change roles after a review, see why somebody can or cannot do something, manage API keys with scopes, and search and export the audit history. A saved role changes the next answer. [#58](https://github.com/noxfabricai/nf-ui/issues/58)
- **Billing and usage portal template.** A standalone portal with a cost breakdown, quotas with requests for more, budget alerts and invoices. The sample accounts are billed in US dollars, euros and Japanese yen, and amounts in two currencies are never added up. [#60](https://github.com/noxfabricai/nf-ui/issues/60)

### Fixed

- **Form controls.** Text fields and selects keep their 28px height in the compact density when a system font with taller lines, such as Noto Sans, replaces Instrument Sans.

## 0.7.0

2026-12-28 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.7.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/6)

Props and callbacks from 0.6.0 keep working.

### Added

- **Service announcements.** ServiceAnnouncements shows incidents and planned maintenance with their impact, progress, affected services and regions, window, time zone, last update and status link. Copies from several feeds become one banner, and a dismissal expires when the severity changes. `mergeAnnouncements`, `applyDismissals` and `announcementStates` are new in `@noxfabric/ui/models`. [#55](https://github.com/noxfabricai/nf-ui/issues/55)
- **Session prompts.** SessionGuard warns before a session expires and lets people extend it, sign in again or sign out while their work stays on the page. It also asks for a recent sign-in before sensitive actions. The countdown is never announced, and nothing is stored. `sessionPhase` is new in `@noxfabric/ui/models`. [#57](https://github.com/noxfabricai/nf-ui/issues/57)
- **Dashboards.** DashboardBuilder arranges your widgets in a grid that people can change and save. They move, resize, hide and reset widgets with the keyboard or a pointer, with separate layouts for large, medium and small widths. Shared filters reach every widget, and a widget that fails leaves the others working. `readDashboardLayout` is new in `@noxfabric/ui/models`. [#47](https://github.com/noxfabricai/nf-ui/issues/47)
- **Notifications.** NotificationCenter lists updates from your services by severity, source or date, with unread counts and links to the affected resources. People mark notifications as read one by one or all at once, and your app saves it. Events that arrive twice show once. `mergeNotifications` is new in `@noxfabric/ui/models`. [#49](https://github.com/noxfabricai/nf-ui/issues/49)
- **Help panel.** HelpPanel shows documentation beside the page, which stays in place and usable. The route picks the topic, a deep link opens one section, and code examples have copy buttons. Closing returns the focus, and help that is missing or fails links to your documentation. `findHelpTopic` is new in `@noxfabric/ui/models`. [#51](https://github.com/noxfabricai/nf-ui/issues/51)
- **Templates.** The Vite React starter ships as a standalone Vite 8 and React 19 workspace that installs the published `@noxfabric/ui@0.6.0`. It mounts Theme once, keeps theme and density controls, and renders a server-paged resource list over a typed host adapter with synthetic, empty and error fixtures. [#46](https://github.com/noxfabricai/nf-ui/issues/46)
- **Keyboard shortcuts.** ShortcutManager lists the shortcuts of your console by scope and lets people press new keys, turn shortcuts off and go back to the defaults. Keys that are already in use are found before they are saved. ShortcutKeys runs the shortcuts, and is quiet while people type or a modal is open. `resolveShortcuts` is new in `@noxfabric/ui/models`. [#53](https://github.com/noxfabricai/nf-ui/issues/53)

### Fixed

- **AuditLogExplorer** keeps filter text that people type while the page is still starting.
- **Templates.** The Vite React starter opens in system theme, and a resource created while the empty or error fixture is showing stays in the list once the view returns to synthetic data. [#46](https://github.com/noxfabricai/nf-ui/issues/46)

## 0.6.0

2026-12-28 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.6.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/5)

Props and callbacks from 0.5.0 keep working.

### Added

- **Styling contracts.** Theme, Button, Panel and DataTable expose documented styling parts. The optional layered stylesheet lets hosts set CSS cascade order. [#85](https://github.com/noxfabricai/nf-ui/issues/85)

- **Charts.** ChartPanel and MetricsExplorer draw lines, areas and stacked bars. New props are `mode`, `stacked`, `granularity`, `timeFormat`, `completeThrough`, `spans`, `differentiate`, `legend` and `height`. A series takes a `format` and a `slot`. DataTable columns take a `percent` format, and `fractionDigits` for currency. `timeBuckets` is new in `@noxfabric/ui/models`. [#88](https://github.com/noxfabricai/nf-ui/issues/88)
- **Pricing calculator.** Preview host-provided charges, unit rates and quote freshness with stale-request handling. [#41](https://github.com/noxfabricai/nf-ui/issues/41)
- **Invoice Explorer.** Filter invoices, inspect charges, credits and taxes, and request host-authorized statements. [#45](https://github.com/noxfabricai/nf-ui/issues/45)
- **QuotaManager.** Review usage and request capacity increases by region. [#43](https://github.com/noxfabricai/nf-ui/issues/43)
- **BudgetManager.** Compare spending and configure host-managed notification rules. [#42](https://github.com/noxfabricai/nf-ui/issues/42)
- **Workflow options.** Customize timeline grouping, inspector tabs, time presets, navigation shortcuts and wizard estimates. Hosts can require credential inputs, page filtered audit records and require reauthentication or a reason before deletion. [#89](https://github.com/noxfabricai/nf-ui/issues/89)
- **Cost and usage.** CostExplorer groups, filters, compares and exports costs. UsageMeter and QuotaAlerts explain allowances, thresholds and overages. `summarizeCosts`, `costCsv` and `summarizeUsage` are new in the models. [#39](https://github.com/noxfabricai/nf-ui/issues/39), [#40](https://github.com/noxfabricai/nf-ui/issues/40)
- **Localization.** LocaleProvider translates the text and accessible names of the library, and formats numbers, dates and times for a locale and time zone. `@noxfabric/ui/messages` exports the English text of every component. Components with text also take a `messages` prop. [#81](https://github.com/noxfabricai/nf-ui/issues/81)
- **Links.** Navigation, Breadcrumbs, NavTabs, Pagination, CommandPalette and DataTable render native links and accept the link of your router as `linkComponent`. LinkButton is a link that looks like a button. Navigation items take a `badge`, and `onNavigate` is now optional. `safeHref` and `pageHref` are new in `@noxfabric/ui/models`. [#84](https://github.com/noxfabricai/nf-ui/issues/84)
- **Server tables.** DataTable has `server` and `unpaged` modes, columns described as plain data, formats, linked cells and rows, `toolbar`, `loadingContent` and `columnFeatures`. [#87](https://github.com/noxfabricai/nf-ui/issues/87)
- **Form controls.** Field, TextInput, TextArea, Select, Checkbox, RadioGroup and Switch. [#82](https://github.com/noxfabricai/nf-ui/issues/82)
- **Console primitives.** Dialog, ConfirmDialog, Notice, EmptyState, Tabs, NavTabs, Skeleton, Toast, Panel, DescriptionList, PageHeader, Breadcrumbs and Pagination. [#83](https://github.com/noxfabricai/nf-ui/issues/83)
- **Brands and theme modes.** `--nf-brand-*` inputs, the `system` and `inherit` themes, and `noxfabric theme` in the CLI, which turns a JSON file of colors into CSS. [#79](https://github.com/noxfabricai/nf-ui/issues/79), [#80](https://github.com/noxfabricai/nf-ui/issues/80)
- **Tokens** for spacing, type, fonts, radius, elevation, focus, control edges, charts and the dialog backdrop. [#86](https://github.com/noxfabricai/nf-ui/issues/86), [#92](https://github.com/noxfabricai/nf-ui/issues/92)
- **Buttons and status.** Button and CopyButton take `size` and `icon`, and CopyButton has an `iconOnly` form. StatusIndicator takes `icon`, `marker` and `size`. Metric has loading and empty states. [#71](https://github.com/noxfabricai/nf-ui/issues/71), [#90](https://github.com/noxfabricai/nf-ui/issues/90)

### Changed

- Event and trace colors use stylesheet rules. The CSP guide covers strict deployment and fallbacks for dynamic geometry. [#91](https://github.com/noxfabricai/nf-ui/issues/91)
- `@noxfabric/ui` installs without a lifecycle hook. Use `noxfabric banner` to display the NF-UI banner. Import `@noxfabric/ui-sdk/components.json` for the complete offline catalog. [#93](https://github.com/noxfabricai/nf-ui/issues/93)

- Series in MetricsExplorer keep their color when a filter hides others.
- Chart legends use square samples in place of dots. With more than three series, one sample explains the comparison.
- A Metric without a value shows "No data" instead of a blank.
- Loading buttons show a spinner and keep their width and name. Disabled buttons look the same in every tone.
- ApiKeyManager confirms rotation and revocation in a modal dialog instead of an inline row. Errors from those two actions appear in the dialog. Focus returns to the button that opened it, or to the table when that button is disabled.
- Labels sit above the controls of the API key form and the bulk role editor. Checkboxes sit beside their labels.
- Digits have equal widths in apps built with Vite, as they already had elsewhere. The CSS minifier used to drop that setting.
- Text on primary buttons uses `--nf-on-accent`, which defaults to `--nf-surface` as before.

### Accessibility corrections

- Chart series after the first have a pattern as well as a color, and bars of the comparison period have an outline. Use `differentiate={false}` for plain bars.
- The table button of a chart keeps the name "Show table" and reports whether it is pressed. The `hideTable` message is deprecated and no longer shown.
- The focus ring has its own color and a gap, so it stays visible on filled controls.
- Borders of inputs, selects and text areas reach 3:1 against the surface next to them.
- The second chart color is `#c97b1d` in the light theme, because `#d68623` reached only 2.9:1 on white. The dark theme keeps the old value.
- Dialog titles are level 2 headings, and dialog text is linked as the description. Focus stays in the dialog while an action is pending.
- Config, wizard, role and API key fields use visible labels as their names and link their errors with `aria-describedby`.
- Breadcrumbs in Navigation are a labelled landmark with one current item.
- The DataTable pager is a navigation landmark named after the table, and announces the new range.

## 0.5.0

Released 2026-12-27 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.5.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/4)

### Added

- PermissionsMatrix, RoleEditor and EffectiveAccessInspector to review and stage role permissions and explain access decisions.
- PolicyEditor with visual and JSON modes, and NetworkAllowlistEditor for IPv4 and IPv6 ranges.
- AuditLogExplorer with filters in the URL, and ApprovalPanel for approval requests.
- ApiKeyManager, ScopePicker and SecretManager for keys, scopes, expiry and rotation history.
- PageOutline, a sticky outline for wide screens.

## 0.4.0

Released 2026-12-27 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.4.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/3)

The first version on npm.

### Added

- ResourceWizard, with conditional steps, a cost review and opt-in drafts.
- KeyValueEditor and ConfigurationEditor, with an optional YAML codec in `@noxfabric/ui/yaml`.
- DiffViewer, ChangePreview and DeploymentManager to compare revisions, review changes and roll back.
- DependencyGraph and RulesEditor.
- DeleteDialog and UnsavedChangesGuard.
- `@noxfabric/ui-sdk`, an offline copy of the component catalog, and `@noxfabric/cli` to browse it from a terminal.

## 0.3.0

Released 2026-12-27 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.3.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/2)

### Added

- TimeRangePicker, ChartPanel, MetricsExplorer and AlertRuleEditor.
- ServiceTopology, TraceWaterfall and LiveLogViewer.
- EventTimeline, JSONInspector and MessageInspector.
- Helpers for time ranges, aggregation and alert evaluation in `@noxfabric/ui/models`.

## 0.2.0

Released 2026-12-27 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.2.0) · [Milestone](https://github.com/noxfabricai/nf-ui/milestone/1)

### Added

- DataTable, FilterBuilder, SavedViews, ComparisonTable and SplitPanel.
- ResourceTree, ResourcePicker, CommandPalette and Navigation.
- BulkActionBar, ScopeSwitcher and OperationsCenter.
- `@noxfabric/ui/models`, with helpers for queries and shareable URLs that need no browser.

## 0.1.0

Released 2026-12-27 · [Release](https://github.com/noxfabricai/nf-ui/releases/tag/v0.1.0)

### Added

- Theme, with light and dark palettes and comfortable or compact density.
- Button, CopyButton, Metric and StatusIndicator.
- The component catalog, and examples for Vite and both Next.js routers.
