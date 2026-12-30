# Workflow options

Workflow components accept opt-in configuration and slots. Keep data loading,
authorization and writes in the host.

- Use EventTimeline's `groupBy` to map events to group labels and
  `eventDetail` to render an event ID in a custom details area. The default
  grouping uses the correlation ID. Use MessageInspector's `tabs` to choose
  and order the built-in tabs. `tabFooter` receives the ID of the active tab. Slots
  receive identifiers so hosts can supply already authorized content.
- Set TimeRangePicker's `presets` to a list of positive whole-minute durations
  and labels. Absolute ranges are still available. Use
  `Navigation.preferences.showShortcuts` to hide the pinned and recent menu.
  Omit ResourceWizard's `estimate` to leave the cost estimate out of review.
- Pass allowed environments and scopes to ApiKeyManager.
  `creationPolicy.requiredScopes`, `requireAllowlist` and
  `maximumExpiryDays` add client-side requirements. The host must validate
  them again when creating a key. The default still requires an environment,
  a future expiry and at least one allowed scope, and rejects unrestricted CIDRs.
- Set AuditLogExplorer's `filterControls` to choose which built-in fields are
  available. In paged mode `paging.onQueryChange` receives the cleaned filters and a
  one-based page number. Pass already filtered rows and the current page back
  after fetching them. Date filters are inclusive UTC days. Existing URL
  fields retain their names and date representation.
- Add `reason={{ required: true }}` to DeleteDialog to request a reason.
  Supply `reauthenticate` to open the host's own identity flow. Only a resolved
  `true` lets deletion proceed. High-severity actions still require the exact
  resource name. When the callback rejects with an Error, the dialog shows its
  message. The delete callback receives the reason and must authorize
  and validate the request itself.
