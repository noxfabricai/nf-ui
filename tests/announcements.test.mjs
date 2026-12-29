import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { LocaleProvider, ServiceAnnouncements } from "@noxfabric/ui";
import { applyDismissals, mergeAnnouncements } from "@noxfabric/ui/models";

const incident = {
  id: "a",
  kind: "incident",
  title: "Slow queries",
  severity: "minor",
  state: "identified",
  services: ["Database"],
  regions: ["East"],
  updatedAt: "2026-12-28T10:00:00Z",
};
const maintenance = {
  id: "m",
  kind: "maintenance",
  title: "Upgrade",
  severity: "minor",
  state: "scheduled",
  services: ["Database"],
  startsAt: "2027-01-10T22:00:00Z",
  endsAt: "2027-01-11T01:00:00Z",
  updatedAt: "2026-12-27T15:30:00Z",
};
const html = (announcements, props) =>
  render(h(ServiceAnnouncements, { announcements, ...props }));

test("copies of one event are joined and the latest update wins", () => {
  const west = {
    ...incident,
    severity: "major",
    services: ["Database", "API"],
    regions: ["West"],
    // The same moment, written another way.
    updatedAt: Date.UTC(2026, 11, 28, 10),
  };
  for (const [copies, regions] of [
    [
      [incident, west],
      ["East", "West"],
    ],
    [
      [west, incident],
      ["West", "East"],
    ],
  ]) {
    const [merged, ...rest] = mergeAnnouncements(copies);
    assert.equal(rest.length, 0);
    assert.equal(merged.severity, "major");
    assert.deepEqual(merged.services.toSorted(), ["API", "Database"]);
    assert.deepEqual(merged.regions, regions);
  }
  // A later update replaces the earlier one, so recovered regions drop out.
  const later = { ...incident, updatedAt: "2026-12-28T11:00:00+00:00" };
  assert.deepEqual(mergeAnnouncements([later, west]), [later]);
  assert.deepEqual(mergeAnnouncements([west, later]), [later]);
  // An unknown time never replaces a known one.
  const unknown = { ...incident, updatedAt: "soon", state: "resolved" };
  assert.deepEqual(mergeAnnouncements([incident, unknown]), [incident]);
  assert.deepEqual(mergeAnnouncements([unknown, incident]), [incident]);
  assert.equal(mergeAnnouncements([unknown, unknown]).length, 1);
  assert.equal(
    "regions" in mergeAnnouncements([maintenance, maintenance])[0],
    false,
  );
});

test("severe announcements come first and finished ones last", () => {
  const list = [
    { ...incident, id: "done", severity: "critical", state: "resolved" },
    maintenance,
    { ...incident, id: "critical", severity: "critical" },
    incident,
  ];
  assert.deepEqual(
    mergeAnnouncements(list).map((a) => a.id),
    ["critical", "m", "a", "done"],
  );
});

test("a dismissal expires when the severity goes up or down", () => {
  const dismissals = [
    { id: "a", severity: "major" },
    { id: "other", severity: "minor" },
  ];
  const at = (severity) =>
    applyDismissals([{ ...incident, severity }], dismissals);
  assert.deepEqual(at("major"), { visible: [], expired: [] });
  for (const severity of ["minor", "critical"]) {
    const { visible, expired } = at(severity);
    assert.equal(visible.length, 1);
    assert.deepEqual(expired, [dismissals[0]]);
  }
  // Progress alone keeps it hidden.
  assert.deepEqual(
    applyDismissals(
      [{ ...incident, severity: "major", state: "monitoring" }],
      dismissals,
    ).visible,
    [],
  );
});

test("windows name their time zone and keep the exact time", () => {
  assert.match(
    html([maintenance]),
    /<dt>Starts<\/dt><dd><time dateTime="2027-01-10T22:00:00.000Z" title="2027-01-10T22:00:00.000Z">Jan 10, 2027, 22:00 UTC</,
  );
  const berlin = render(
    h(
      LocaleProvider,
      { locale: "de-DE", timeZone: "Europe/Berlin" },
      h(ServiceAnnouncements, { announcements: [maintenance] }),
    ),
  );
  assert.match(
    berlin,
    /title="2027-01-10T22:00:00.000Z">10\. Jan\. 2027, 23:00 MEZ</,
  );
  assert.match(html([{ ...maintenance, state: "completed" }]), /<dt>Ended</);
  // A time without a zone would mean another moment on each machine.
  for (const startsAt of [null, "2027-01-10T22:00:00", "next week", NaN])
    assert.match(
      html([{ ...maintenance, startsAt }]),
      /<dt>Starts<\/dt><dd>To be confirmed</,
    );
  assert.match(html([{ ...incident, updatedAt: "" }]), /<dd>Not available</);
  assert.doesNotMatch(html([incident]), /<dt>(Started|Ends)/);
});

test("status links are native, named after the event and safe", () => {
  assert.match(
    html([{ ...incident, href: "https://status.example.com/a" }]),
    /<a (?=[^>]*href="https:\/\/status\.example\.com\/a")(?=[^>]*aria-label="View status: Slow queries")/,
  );
  assert.doesNotMatch(
    html([{ ...incident, href: "javascript:alert(1)" }]),
    /<a /,
  );
  assert.doesNotMatch(html([incident]), /<(a|button) /);
});

test("a refresh error shows only when there is one", () => {
  assert.match(html([], { error: "Offline" }), /role="alert".*Offline/);
  for (const error of [undefined, null, false, ""])
    assert.doesNotMatch(html([], { error }), /role="alert"/);
});

test("the current state is marked and the live region is there without news", () => {
  assert.match(html([incident]), /<li aria-current="step">Identified</);
  assert.match(
    html([]),
    /<div aria-live="polite" aria-atomic="true" class="nf-visually-hidden"><\/div><\/div>$/,
  );
});
