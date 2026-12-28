import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import * as ui from "@noxfabric/ui";
import {
  aggregateSamples,
  costCsv,
  summarizeCosts,
  summarizeUsage,
  timeBuckets,
} from "@noxfabric/ui/models";

const day = 86400000;
const text = (html) => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");

test("calendar buckets follow the zone through clock changes and mark cut-off units", () => {
  const zone = "America/New_York";
  const hours = (start, end, unit) =>
    timeBuckets({ start, end }, unit, zone).map((b) => [
      (b.end - b.start) / 3600000,
      b.partial,
    ]);
  // Clocks change on March 8 and November 1, 2026.
  assert.deepEqual(
    hours(Date.UTC(2026, 2, 7, 5), Date.UTC(2026, 2, 10, 4), "day"),
    [
      [24, false],
      [23, false],
      [24, false],
    ],
  );
  assert.deepEqual(
    hours(Date.UTC(2026, 10, 1, 4), Date.UTC(2026, 10, 2, 5), "day"),
    [[25, false]],
  );
  assert.equal(
    hours(Date.UTC(2026, 10, 1, 4), Date.UTC(2026, 10, 2, 5), "hour").length,
    25,
  );
  assert.deepEqual(
    hours(Date.UTC(2026, 2, 7, 12), Date.UTC(2026, 2, 8, 12), "day"),
    [
      [17, true],
      [7, true],
    ],
  );
  // Midnight does not exist in Santiago on September 6, 2026.
  const santiago = timeBuckets(
    { start: Date.UTC(2026, 8, 5, 4), end: Date.UTC(2026, 8, 7, 3) },
    "day",
    "America/Santiago",
  );
  assert.deepEqual(
    santiago.map((b) => (b.end - b.start) / 3600000),
    [24, 23],
  );
  // Hours start on the local hour in zones with a half-hour offset.
  const [first] = timeBuckets({ start: 0, end: 1 }, "hour", "Asia/Kolkata");
  assert.equal(first.end, 1);
  assert.equal(
    timeBuckets({ start: 0, end: 7200000 }, "hour", "Asia/Kolkata")[0].end,
    1800000,
  );
  const starts = (unit) =>
    timeBuckets(
      { start: Date.UTC(2026, 0, 28), end: Date.UTC(2026, 2, 2) },
      unit,
      "UTC",
    ).map((b) => new Date(b.start).toISOString().slice(5, 10));
  assert.deepEqual(starts("month"), ["01-28", "02-01", "03-01"]);
  assert.deepEqual(starts("week").slice(0, 3), ["01-28", "02-02", "02-09"]);
  assert.throws(() =>
    timeBuckets({ start: 0, end: 20000 * 60000 }, "minute", "UTC"),
  );
  assert.throws(() => timeBuckets({ start: 0, end: 1 }, "day", "Nowhere"));
});

test("samples aggregate into calendar buckets and keep gaps", () => {
  const range = { start: 0, end: 3 * day };
  const points = [0, 1, 2 * day, 3 * day].map((time) => ({ time, value: 2 }));
  assert.deepEqual(
    aggregateSamples(points, range, timeBuckets(range, "day", "UTC"), "sum"),
    [4, null, 2],
  );
  assert.throws(() => aggregateSamples(points, range, [], "sum"));
});

const chart = (props) =>
  render(
    h(ui.ChartPanel, {
      title: "Rate",
      range: { start: 0, end: 2 * day, zone: "UTC" },
      granularity: "day",
      series: [
        {
          id: "a",
          label: "A",
          unit: "x",
          points: [
            { time: 0, value: 0.42 },
            { time: day, value: 42 },
          ],
        },
      ],
      ...props,
    }),
  );
const formatted = (format, locale) =>
  text(
    render(
      h(
        ui.LocaleProvider,
        { locale },
        h(ui.DataTable, {
          label: "t",
          rows: [{ id: "a", n: 42 }],
          rowKey: "id",
          columns: [{ field: "n", label: "N", format }],
        }),
      ),
    ),
  );

test("percent formats name their scale", () => {
  const percent = (scale) => ({ type: "percent", scale });
  assert.match(formatted(percent("points")), /\|42%\|/);
  assert.match(formatted(percent("ratio")), /\|4,200%\|/);
  assert.match(formatted(percent("points"), "de-DE"), /\|42\s%\|/);
  assert.match(
    formatted({ type: "currency", currency: "USD", fractionDigits: 4 }),
    /\|\$42\.0000\|/,
  );
  const series = (format) => [
    {
      id: "a",
      label: "A",
      unit: "share",
      format,
      points: [{ time: 0, value: 0.42 }],
    },
  ];
  assert.match(
    chart({ series: series(percent("ratio")) }),
    /aria-valuetext="Jan 1, 1970 · A 42%"/,
  );
  assert.match(chart({ series: series(percent("points")) }), /A 0\.42%"/);
  assert.match(chart({ series: series() }), /A 0\.42 share"/);
});

test("series after the first differ without color, and a filter keeps their style", () => {
  const series = ["a", "b", "c"].map((id) => ({
    id,
    label: id,
    unit: "x",
    dimensions: { id },
    points: [
      { time: 0, value: 1 },
      { time: day, value: 2 },
    ],
  }));
  const fills = (html) => new Set(html.match(/fill="url\([^)]*\)"/g));
  assert.equal(fills(chart()).size, 0);
  assert.equal(fills(chart({ series })).size, 2);
  assert.equal(fills(chart({ series, differentiate: false })).size, 0);
  const lines = chart({ series, mode: "line" });
  assert.equal(new Set(lines.match(/stroke-dasharray="[^"]+"/g)).size, 2);
  assert.match(chart({ series: [{ ...series[0], slot: 2 }] }), /nf-chart-3/);
  // The table button and the values do not depend on the legend.
  const plain = chart({ series, legend: "none", height: 240 });
  assert.doesNotMatch(plain, /nf-key/);
  assert.match(plain, /Show table/);
  assert.match(plain, /aria-valuetext="Jan 1, 1970 · a 1 x · b 1 x · c 1 x"/);
  assert.match(plain, /--nf-plot:240px/);
});

test("partial buckets and spans are part of the values that are read out", () => {
  const html = chart({
    range: { start: 0, end: 2 * day - 1, zone: "UTC" },
    completeThrough: day - 1,
    spans: [{ start: 0, end: 1, label: "Estimated" }],
  });
  assert.match(html, /aria-valuetext="[^"]* · Partial period, Estimated"/);
  assert.doesNotMatch(chart({ completeThrough: 2 * day }), /Partial/);
});

const range = {
  start: 10 * day,
  end: 12 * day,
  zone: "UTC",
  comparison: { start: 8 * day, end: 10 * day },
};
const entry = (time, amount, service, more) => ({
  time: time * day,
  amount,
  dimensions: service ? { service } : {},
  ...more,
});
const entries = [
  entry(10, 0.1, "Compute"),
  entry(10, 0.2, "Compute"),
  entry(11, -0.05, "Compute"),
  entry(11, 5, "=SUM(A1)", { estimated: true }),
  entry(11, 1),
  entry(8, 0.5, "Compute"),
  entry(9, 3, "Retired"),
  entry(12, 99, "Compute"),
  entry(7, 99, "Compute"),
  entry(10, NaN, "Compute"),
];
const view = { groupBy: "service", filters: {}, compare: true };

test("costs separate credits and estimates, and stay inside both periods", () => {
  const query = {
    range,
    view,
    granularity: "day",
    completeThrough: 11.5 * day,
  };
  const { groups, total, rows } = summarizeCosts(entries, query);
  assert.deepEqual(
    groups.map((g) => [g.id, g.current.net, g.previous.net]),
    [
      ["=SUM(A1)", 5, 0],
      ["", 1, 0],
      ["Compute", 0.25, 0.5],
      ["Retired", 0, 3],
    ],
  );
  assert.deepEqual(total.current, {
    charges: 6.3,
    credits: -0.05,
    net: 6.25,
    estimated: 5,
    hasEstimate: true,
  });
  assert.equal(rows.length, 6);
  assert.deepEqual(
    rows.map((r) => r.partial),
    [false, true, true, true, false, false],
  );
  const alone = summarizeCosts(entries, {
    ...query,
    view: { ...view, compare: false, filters: { service: "Compute" } },
  });
  assert.equal(alone.total.current.net, 0.25);
  assert.equal(alone.total.previous, null);
  const csv = costCsv(rows, "USD").split("\r\n");
  assert.equal(csv.length, 7);
  assert.equal(
    csv[1],
    "current,1970-01-11T00:00:00.000Z,1970-01-12T00:00:00.000Z,Compute,USD,0.3,0,0.3,0,false,false",
  );
  assert.match(csv.join("\n"), /,'=SUM\(A1\),USD,5,0,5,5,true,true/);
  assert.match(csv.join("\n"), /,Compute,USD,0,-0\.05,-0\.05,/);
});

test("every amount in the explorer has the same precision", () => {
  const show = (props) =>
    render(h(ui.CostExplorer, { entries, range, currency: "USD", ...props }));
  const table = (html) => text(html.slice(html.lastIndexOf("<table")));
  for (const [digits, html] of [
    [2, show()],
    [4, show({ fractionDigits: 4 })],
    [0, show({ currency: "JPY" })],
  ])
    for (const [, amount] of table(html).matchAll(/[$¥]([\d.,]+)/g))
      assert.equal((amount.split(".")[1] ?? "").length, digits, amount);
  assert.match(
    table(show()),
    /Compute\|Final\|\$0\.30\|-\$0\.05\|\$0\.25\|\$0\.50\|-\$0\.25 \(-50%\)/,
  );
  assert.match(table(show()), /Unassigned/);
  assert.match(
    show({ completeThrough: 11 * day }),
    /does not compare equal periods/,
  );
  assert.match(show({ entries: [] }), /No costs match/);
  // An error keeps the last known costs.
  const failed = show({ error: "Offline", onRetry() {} });
  assert.match(failed, /role="alert"[^>]*>.*Offline.*Retry/s);
  assert.match(failed, /Compute/);
  assert.doesNotMatch(failed, /Export/);
});

test("small groups are added up in the chart and listed in the table", () => {
  const many = Array.from({ length: 8 }, (_, i) =>
    entry(10, 8 - i, "Service " + i),
  );
  const html = render(
    h(ui.CostExplorer, { entries: many, range, currency: "USD" }),
  );
  assert.match(html, /Other \(3\) \$6\.00/);
  assert.match(html.slice(html.lastIndexOf("<table")), /Service 7/);
});

test("usage states cover unknown, unlimited, exhausted and exceeded limits", () => {
  const state = (used, limit, thresholds) => {
    const s = summarizeUsage({ used, limit, thresholds });
    return [s.state, s.status, s.remaining, s.overage];
  };
  assert.deepEqual(state(0, 10), ["normal", "success", 10, 0]);
  assert.deepEqual(state(8, 10), ["threshold", "warning", 2, 0]);
  assert.deepEqual(state(8, 10, []), ["normal", "success", 2, 0]);
  assert.deepEqual(state(7, 100, [{ at: 0.07, status: "info" }]), [
    "threshold",
    "info",
    93,
    0,
  ]);
  assert.deepEqual(state(10, 10), ["exhausted", "danger", 0, 0]);
  assert.deepEqual(state(0, 0), ["exhausted", "danger", 0, 0]);
  assert.deepEqual(state(12, 10), ["over", "danger", 0, 2]);
  assert.equal(state(5, "unlimited")[0], "unlimited");
  for (const [used, limit] of [
    [null, 10],
    [5, null],
    [-1, 10],
    [NaN, 10],
    [5, Infinity],
  ])
    assert.equal(state(used, limit)[0], "unknown");
});

test("a meter has text for every state, and a bar only with a known limit", () => {
  const meter = (props) =>
    render(
      h(ui.UsageMeter, {
        label: "Calls",
        used: 5,
        limit: 10,
        unit: "calls",
        ...props,
      }),
    );
  const over = meter({
    used: 12,
    resetsAt: "2027-01-01T00:00:00Z",
    resetPeriod: "month",
  });
  assert.match(over, /Over limit/);
  assert.match(
    over,
    /aria-valuetext="12 of 10 calls used\. 120% used\. 2 calls over the limit"/,
  );
  assert.match(over, /aria-valuemax="12"/);
  assert.match(
    over,
    /title="2027-01-01T00:00:00\.000Z">Resets Jan 1, 2027, 00:00 UTC/,
  );
  assert.match(over, /Alerts at 80% \(8 calls\)/);
  assert.match(meter({ used: 10 }), /Limit reached.*0 calls remaining/s);
  assert.match(meter({ limit: 0, used: 0 }), /Limit reached/);
  for (const [props, expected] of [
    [{ limit: "unlimited" }, /Unlimited.*5 calls used.*No limit applies/s],
    [{ limit: null }, /Unknown.*5 calls used.*The limit is not available/s],
    [
      { used: null },
      /Unknown.*Usage is not available\. The limit is 10 calls/s,
    ],
  ]) {
    assert.match(meter(props), expected);
    assert.doesNotMatch(meter(props), /role="meter"/);
  }
  // A day stays the same in every zone.
  assert.match(
    render(
      h(
        ui.LocaleProvider,
        { timeZone: "America/New_York" },
        h(ui.UsageMeter, {
          label: "a",
          used: 1,
          limit: 2,
          resetsAt: "2027-01-01",
        }),
      ),
    ),
    /Resets Jan 1, 2027</,
  );
});

test("alerts list only quotas that need attention, most severe first", () => {
  const html = render(
    h(ui.QuotaAlerts, {
      quotas: [
        ["Fine", 1],
        ["Near", 9],
        ["Full", 10],
        ["Over", 15],
        ["Lost", null],
      ].map(([label, used]) => ({ id: label, label, used, limit: 10 })),
    }),
  );
  assert.deepEqual(
    [...html.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1]),
    [
      "Over is over the limit",
      "Full reached the limit",
      "Near reached 80% of the limit",
    ],
  );
  assert.doesNotMatch(html, /Dismiss/);
});
