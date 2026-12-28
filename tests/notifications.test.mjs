import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { LocaleProvider, NotificationCenter } from "@noxfabric/ui";
import { mergeNotifications } from "@noxfabric/ui/models";

const event = {
  id: "a",
  title: "Replication is behind",
  severity: "warning",
  source: "Database",
  occurredAt: "2026-12-28T10:00:00Z",
};
const html = (notifications, props, locale) =>
  render(
    h(
      LocaleProvider,
      locale,
      h(NotificationCenter, { notifications, ...props }),
    ),
  );
const headings = (markup) =>
  [...markup.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(([, text]) =>
    text.replace(/<[^>]+>/g, ""),
  );

test("a delivery that arrives twice shows once and stays read", () => {
  const copy = {
    ...event,
    severity: "critical",
    // The same moment, written another way.
    occurredAt: Date.UTC(2026, 11, 28, 10),
    resources: [
      { id: "1", label: "one" },
      { id: "2", label: "two" },
    ],
  };
  const read = { ...event, read: true, resources: [{ id: "1", label: "one" }] };
  for (const copies of [
    [read, copy],
    [copy, read],
  ]) {
    const [merged, ...rest] = mergeNotifications(copies);
    assert.equal(rest.length, 0);
    assert.equal(merged.read, true);
    assert.equal(merged.severity, "critical");
    assert.deepEqual(merged.resources.map((r) => r.id).sort(), ["1", "2"]);
  }
  assert.equal("resources" in mergeNotifications([event, event])[0], false);
});

test("an event that happens again is unread, in any order of arrival", () => {
  const read = { ...event, read: true };
  const again = { ...event, occurredAt: "2026-12-28T11:00:00+00:00" };
  assert.deepEqual(mergeNotifications([read, again]), [again]);
  assert.deepEqual(mergeNotifications([again, read]), [again]);
  // An unknown time never replaces a known one.
  const unknown = { ...event, occurredAt: "soon" };
  assert.deepEqual(mergeNotifications([event, unknown]), [event]);
  assert.deepEqual(mergeNotifications([unknown, event]), [event]);
});

test("the latest come first and unknown times last", () => {
  const at = (id, occurredAt) => ({ ...event, id, occurredAt });
  const list = [
    at("none", ""),
    at("old", "2026-12-01T00:00:00Z"),
    at("local", "2026-12-28T10:00:00"),
    at("new", "2026-12-28T10:00:00Z"),
  ];
  assert.deepEqual(
    mergeNotifications(list).map((n) => n.id),
    ["new", "old", "none", "local"],
  );
});

test("groups have an order, a heading and an unread count", () => {
  const list = [
    { ...event, id: "1", severity: "info", source: "Webhooks" },
    { ...event, id: "2", severity: "critical", source: "API", read: true },
    { ...event, id: "3", severity: "info", source: "API" },
    { ...event, id: "4", occurredAt: "2026-12-27T23:30:00Z" },
    { ...event, id: "5", occurredAt: "" },
  ];
  const severity = html(list);
  assert.deepEqual(headings(severity), ["Critical", "Warning", "Information"]);
  assert.deepEqual(
    [...severity.matchAll(/nf-badge">([^<]*)</g)].map((m) => m[1]),
    ["2 unread", "2 unread"],
  );
  assert.match(severity, /nf-supporting">4 unread</);
  assert.deepEqual(headings(html(list, { defaultGroupBy: "source" })), [
    "API",
    "Database",
    "Webhooks",
  ]);
  const time = { defaultGroupBy: "time" };
  assert.deepEqual(headings(html(list, time)), [
    "Dec 28, 2026",
    "Dec 27, 2026",
    "Time not available",
  ]);
  // The same moment is another day in Berlin.
  assert.deepEqual(
    headings(html(list, time, { locale: "de-DE", timeZone: "Europe/Berlin" })),
    ["28. Dez. 2026", "Time not available"],
  );
});

test("resources are native links and unsafe URLs are text", () => {
  const markup = html([
    {
      ...event,
      resources: [
        { id: "1", label: "orders", href: "/databases/1" },
        { id: "2", label: "bad", href: "javascript:alert(1)" },
      ],
    },
  ]);
  assert.match(markup, /<a href="\/databases\/1">orders<\/a>/);
  assert.match(markup, /<span>bad<\/span>/);
  assert.doesNotMatch(markup, /javascript/);
});

test("read controls need a callback, and loading, empty and error differ", () => {
  assert.doesNotMatch(html([event]), /Read:|Mark all/);
  assert.match(
    html([event], { onReadChange() {} }),
    /aria-label="Read: Replication is behind"/,
  );
  assert.match(html([]), /No notifications</);
  const loading = html([], { isLoading: true });
  assert.match(loading, /aria-busy="true".*Loading notifications/);
  assert.doesNotMatch(loading, /No notifications|No unread/);
  const failed = html([], { error: "Offline", onRetry() {} });
  assert.match(failed, /role="alert".*Offline.*Retry/);
  assert.doesNotMatch(failed, /No notifications|No unread/);
});
