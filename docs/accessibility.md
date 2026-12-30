# Accessibility

This page says what was tested, how, and what was not. nf-ui does not claim a WCAG conformance level. Automated rules find only some problems, so the interactive components were also checked with a screen reader.

## What CI checks

`tests/accessibility.spec.mjs` runs on every pull request, in Chromium and Firefox, on the examples of the component reference.

| Check | Covers |
| --- | --- |
| Automated rules | Every component in the light and dark themes, each in comfortable and compact density. It uses the WCAG 2.0, 2.1 and 2.2 rules for levels A and AA of [axe-core](https://github.com/dequelabs/axe-core) |
| States after a click | The same rules after using up to eight buttons in each component. An open dialog is checked in all four combinations, and has to close with Escape |
| Keyboard reach | Tab reaches every visible control of every component, shows a focus ring on it, and leaves the component |

Other tests check behavior: focus that returns after a dialog closes, arrow keys in tabs and trees, announcements in live regions, and the contrast of text, focus rings and input borders in both themes.

Run the audit on your computer:

```sh
npm run check
npm run docs
npm run build:template:next
npx playwright install chromium --only-shell
npm run test:browser -- accessibility
```

## What the audit found

| Component | Finding | Result |
| --- | --- | --- |
| DataTable | The pin and resize controls in the header were 15 and 8 pixels wide. WCAG 2.2 asks for 24 | Fixed |
| DependencyGraph | The button that shows the zoom level was named "Reset zoom", without the level that people see | Fixed |
| Navigation | The count in a badge is not part of the name of its link. The rule reports it | Kept. The description of the link reads the count in words, so that a new count does not rename the link |

## Check with a screen reader

**29 December 2026, nf-ui 0.8.0.** Orca 49.4 and Firefox 162.0.2 on Pop!_OS, with the [component reference](https://ui.noxfabric.com/reference.html), keyboard input only. The results come from the speech transcript of Orca. Nobody listened to the audio.

The check found problems, which are fixed in 0.9.0. The last column says what Orca speaks now. Those words come from a second check with the same versions, with keys sent from a script. A person then checked the changed components again on the same day, before the release.

| Component | Expected | Found in 0.8.0 | After the fixes |
| --- | --- | --- | --- |
| Dialog, ConfirmDialog | The title and description are read on opening. The focus returns to the button that opened it | ConfirmDialog passed. Dialog read only its first field, without the title. The focus returned in both | Unchanged, see the known gaps |
| CommandPalette | The search field and the results are read. The focus returns after closing | The results were read and the focus returned. The search field was not | The dialog, the field, and the number of results are read |
| ResourceTree | The level, position, and open and selected states are read | All but the position | The position among siblings is available. Orca reads it only on request |
| DataTable | Headers are read with each cell. The sort order and the selection are read | Passed, but only an arrow in the header showed the sort order | A new order is read, such as "Sorted by Worker, ascending" |
| PermissionsMatrix | The resource and the action are read with each control | Not checked, because the example was read-only | The example is editable. The row, the column and the permission are read |
| DependencyGraph, ServiceTopology | Each item is read with its relations. The text view has the same content | Passed for a sample of the relations | Not changed |
| ChartPanel, MetricsExplorer | Each step reads the time and the values. The table has the same values | Passed, but the values were read twice | Each step is read once |
| TraceWaterfall | The name, start and duration are read | All but the start | "Storage 98 ms starts at 12 ms" |
| LiveLogViewer | New records do not interrupt reading. The paused state is read | Pause, resume and the expanded state were read | "Paused" is also read when opening a record or scrolling pauses the log |
| Tabs, NavTabs | Tabs are read as tabs, and NavTabs as links with the current page | Passed for a sample of the keys | Not changed |
| Toast, NotificationCenter | The message is read once and does not move the focus | Failed. The messages were not read | The messages are read once |
| Field, RadioGroup, Checkbox, Switch | The label, hint, error and required state are read with the control | Passed, but no example could be submitted | The Field example is a form. After an error the focus moves to the first wrong field, and its error is read |

Not checked: other screen readers and browsers, such as NVDA, JAWS and VoiceOver.

## Known gaps

- **Automated rules** cannot judge whether a name makes sense or whether an announcement comes at the right time. They also leave some color contrast undecided, for example where elements overlap.
- **Inbox** is new and was not checked with a screen reader yet. The automated rules, the keyboard tests and the tests of its announcements pass.
- **Examples** use the sample data and props of the component reference. Other props can lead to markup that was not checked.
- **DataTable with virtual rows** adds rows while Tab moves through them. Leaving a long table with Tab can take many steps. The "Use paged table" button before the table avoids that.
- **LiveLogViewer with more than 500 records** has only some of them on the page. Tab moves through all of them in order. A screen reader that reads without moving the focus finds a group such as "Records 2 to 9,970", with buttons that go to the record after the last one read, in either direction. This was tested with a script, and not yet with a screen reader. The find command of the browser does not reach the other records, but the search field does.
- **Dialog title in Orca.** On a large page in Firefox, Orca can skip the title when the focus starts in a field. It does the same with a plain HTML `dialog` on that page. The title and description are set on the dialog, and Orca reads them when the focus starts on a button.
- **Browsers.** The automated audit does not run in Safari.
- **Not tested for every component:** forced colors, 400% zoom, changed text spacing, touch with a screen reader, and speech input.

## Report a barrier

[Open an issue](https://github.com/noxfabricai/nf-ui/issues/new/choose) with the component, the browser, and the assistive technology. Corrections can ship in any release, as the [versioning policy](versioning.md#accessibility-corrections) explains.
