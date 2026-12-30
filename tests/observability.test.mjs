import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { JSONInspector, EventTimeline, TraceWaterfall } from "@noxfabric/ui";
import {
  encodeTimeRange,
  decodeTimeRange,
  aggregateSamples,
} from "@noxfabric/ui/models";
import {
  localTime,
  resolveTime,
  evaluateAlert,
} from "../packages/ui/dist/observability.js";

test("DST gap, fold, non-hour offset and invalid wall clocks", () => {
  const zone = "America/New_York";
  assert.throws(() => resolveTime("2026-03-08T02:30", zone), /does not exist/);
  const first = resolveTime("2026-11-01T01:30", zone);
  assert.equal(first, Date.UTC(2026, 10, 1, 5, 30));
  assert.equal(resolveTime("2026-11-01T01:30", zone, "later"), first + 3600000);
  assert.equal(localTime(first, zone), localTime(first + 3600000, zone));
  assert.equal(localTime(0, "Asia/Kolkata"), "1970-01-01T05:30:00");
  assert.throws(() => resolveTime("2026-02-30T00:00", "UTC"));
  assert.throws(() => resolveTime("bad", "UTC"));
});
test("absolute URL includes exact milliseconds, zone and comparison and rejects invalid windows", () => {
  const r = {
    start: 123,
    end: 999,
    comparison: { start: -753, end: 123 },
    zone: "Europe/London",
  };
  assert.deepEqual(decodeTimeRange(encodeTimeRange(r)), r);
  for (const url of [
    "from=1&to=1",
    "from=3&to=2",
    "from=0&to=2&compareFrom=0",
    "from=x&to=4",
    "from=0&to=2&zone=invalid",
  ])
    assert.throws(() => decodeTimeRange(url));
});
test("metric bins are half open and preserve gaps, negatives and numeric zero", () => {
  const points = [5, 0, null, 0, -4, 3, 999].map((value, i) => ({
    time: [0, 1, 2, 4, 6, 7, 8][i],
    value,
  }));
  const run = (m) => aggregateSamples(points, { start: 0, end: 8 }, 4, m);
  assert.deepEqual(run("sum"), [5, null, 0, -1]);
  assert.deepEqual(run("average"), [2.5, null, 0, -0.5]);
  assert.deepEqual(run("min"), [0, null, 0, -4]);
  assert.deepEqual(run("max"), [5, null, 0, 3]);
  assert.throws(() => aggregateSamples([], { start: 0, end: 1 }, 0, "sum"));
});
test("preview consecutive breaches, recovery and configurable missing data", () => {
  const rule = {
    threshold: 80,
    direction: "above",
    window: 2,
    missing: "ignore",
  };
  assert.deepEqual(evaluateAlert([81, null, 82, 80], rule), [
    "pending",
    "missing",
    "firing",
    "normal",
  ]);
  assert.deepEqual(
    evaluateAlert([81, null, 82], { ...rule, missing: "recover" }),
    ["pending", "normal", "pending"],
  );
  assert.deepEqual(
    evaluateAlert([70, null, 100], {
      ...rule,
      direction: "below",
      missing: "breach",
    }),
    ["pending", "firing", "normal"],
  );
  assert.throws(() => evaluateAlert([], { ...rule, window: 0 }));
});
test("redaction precedes SSR output and fails closed without mutating the host", () => {
  const value = { password: "private-fixture" };
  const render = (redact) =>
    renderToString(h(JSONInspector, { value, redact }));
  assert.doesNotMatch(
    render((obj) => {
      obj.password = "removed";
      return obj;
    }),
    /private-fixture/,
  );
  assert.equal(value.password, "private-fixture");
  assert.doesNotMatch(
    render(() => {
      throw Error(value.password);
    }),
    /private-fixture/,
  );
  const cyclic = {};
  cyclic.self = cyclic;
  assert.match(
    renderToString(h(JSONInspector, { value: cyclic })),
    /Cannot inspect/,
  );
});
test("event ties sort by key and cyclic span references render once", () => {
  const events = ["b", "a"].map((id) => ({
    id,
    label: "evt-" + id,
    time: 0,
    correlationId: "one",
    payload: {},
  }));
  const html = renderToString(h(EventTimeline, { events }));
  assert.ok(html.indexOf("evt-a") < html.indexOf("evt-b"));
  const spans = [
    { id: "x", parentId: "y" },
    { id: "y", parentId: "x" },
  ].map((s) => ({ ...s, label: s.id, start: 0, durationMs: 0 }));
  assert.equal(
    renderToString(h(TraceWaterfall, { spans })).match(/class="nf-track"/g)
      .length,
    2,
  );
});
