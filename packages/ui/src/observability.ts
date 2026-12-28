import { cached } from "./format-message.js";
import { modelError, timeErrors } from "./model-messages.js";
import type { ValueFormat } from "./value-format.js";

/** UTC epoch milliseconds. The end of each interval is exclusive. */
export type TimeWindow = { start: number; end: number };
export type TimeRange = TimeWindow & { zone: string; comparison?: TimeWindow };
const validTime = (value: number) =>
  Number.isSafeInteger(value) && Number.isFinite(new Date(value).getTime());
function verify(window: TimeWindow) {
  if (
    !validTime(window.start) ||
    !validTime(window.end) ||
    window.start >= window.end
  )
    throw modelError(RangeError, timeErrors, "endAfterStart");
}
function formatter(zone: string) {
  if (!zone) throw modelError(RangeError, timeErrors, "enterZone");
  return cached(
    "clock",
    zone,
    () =>
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }),
  );
}
export function localTime(ms: number, zone: string) {
  const parts = Object.fromEntries(
    formatter(zone)
      .formatToParts(ms)
      .map((p) => [p.type, p.value]),
  );
  return (
    parts.year +
    "-" +
    parts.month +
    "-" +
    parts.day +
    "T" +
    parts.hour +
    ":" +
    parts.minute +
    ":" +
    parts.second
  );
}
/** Check offsets on both sides of a transition, then verify the wall clock. */
export function resolveTime(
  local: string,
  zone: string,
  fold: "earlier" | "later" = "earlier",
) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(local))
    throw modelError(RangeError, timeErrors, "enterLocalTime");
  const target = local.length === 16 ? local + ":00" : local;
  const wall = Date.parse(target + "Z");
  if (!validTime(wall)) throw modelError(RangeError, timeErrors, "invalidDate");
  const candidates = new Set<number>();
  for (const delta of [-86400000, 0, 86400000]) {
    const probe = wall + delta;
    const instant = wall - (Date.parse(localTime(probe, zone) + "Z") - probe);
    if (localTime(instant, zone) === target) candidates.add(instant);
  }
  if (!candidates.size)
    throw modelError(RangeError, timeErrors, "missingLocalTime");
  return (fold === "earlier" ? Math.min : Math.max)(...candidates);
}
export function encodeTimeRange(range: TimeRange) {
  verify(range);
  formatter(range.zone);
  const p = new URLSearchParams({
    from: String(range.start),
    to: String(range.end),
    zone: range.zone,
  });
  if (range.comparison) {
    verify(range.comparison);
    p.set("compareFrom", String(range.comparison.start));
    p.set("compareTo", String(range.comparison.end));
  }
  return p.toString();
}
export function decodeTimeRange(search: string): TimeRange {
  const p = new URLSearchParams(search);
  function read(name: string) {
    const v = p.get(name);
    if (!v || !/^-?\d+$/.test(v)) throw new RangeError("Invalid " + name);
    return Number(v);
  }
  const range: TimeRange = {
    start: read("from"),
    end: read("to"),
    zone: p.get("zone") ?? "UTC",
  };
  if (p.has("compareFrom") || p.has("compareTo"))
    range.comparison = { start: read("compareFrom"), end: read("compareTo") };
  encodeTimeRange(range);
  return range;
}

/** Calendar units. Weeks start on Monday. */
export type Granularity = "minute" | "hour" | "day" | "week" | "month";
/** One bucket. It is partial when the range cuts off part of the unit. */
export type TimeBucket = TimeWindow & { partial: boolean };
const maxBuckets = 10000;

/** The first instant of a local date, or undefined when the zone skipped it. */
function startOfDay(date: string, zone: string) {
  // Some zones change their clocks at midnight, so the day starts later.
  for (const clock of ["T00:00", "T00:30", "T01:00"])
    try {
      return resolveTime(date + clock, zone);
    } catch {}
}
function moveDate(date: string, unit: Granularity, steps: number) {
  const day = new Date(date + "T00:00:00Z");
  if (unit === "month") day.setUTCMonth(day.getUTCMonth() + steps, 1);
  else {
    if (unit === "week")
      day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
    day.setUTCDate(day.getUTCDate() + steps * (unit === "week" ? 7 : 1));
  }
  return day.toISOString().slice(0, 10);
}
/**
 * Splits a window into calendar units of a time zone. A local day has 23 or 25
 * hours when the clocks change. The first and last bucket end at the window.
 */
export function timeBuckets(
  window: TimeWindow,
  granularity: Granularity,
  zone: string,
): TimeBucket[] {
  verify(window);
  formatter(zone);
  let start: number;
  let next: () => number;
  if (granularity === "minute" || granularity === "hour") {
    const size = granularity === "hour" ? 3600000 : 60000;
    const floor = (time: number) => {
      const wall = Date.parse(localTime(time, zone) + "Z");
      const second = Math.floor(time / 1000) * 1000;
      return second - (((wall % size) + size) % size);
    };
    start = floor(window.start);
    let current = start;
    next = () => (current = floor(current + size));
  } else {
    let date = moveDate(
      localTime(window.start, zone).slice(0, 10),
      granularity,
      0,
    );
    start = startOfDay(date, zone) ?? window.start;
    next = () => {
      for (;;) {
        date = moveDate(date, granularity, 1);
        const time = startOfDay(date, zone);
        if (time !== undefined) return time;
      }
    };
  }
  const result: TimeBucket[] = [];
  while (start < window.end) {
    if (result.length === maxBuckets)
      throw new RangeError("Use 1–10000 buckets.");
    const end = next();
    result.push({
      start: Math.max(start, window.start),
      end: Math.min(end, window.end),
      partial: start < window.start || end > window.end,
    });
    start = end;
  }
  return result;
}

export type Sample = { time: number; value: number | null };
export type Aggregation = "sum" | "average" | "max" | "min";
export type MetricSeries = {
  id: string;
  label: string;
  unit: string;
  points: Sample[];
  dimensions?: Record<string, string>;
  tone?: "success" | "warning" | "danger" | "info";
  /** How to show the values. Series with the same unit share one format. */
  format?: ValueFormat;
  /**
   * Place in the chart palette, from 0. Defaults to the position. Set it to keep
   * the color and pattern of a series when others are filtered out.
   */
  slot?: number;
};
/** Position of the bucket that holds a time, or -1 outside all of them. */
function bucketAt(
  time: number,
  range: TimeWindow,
  buckets: number | readonly TimeWindow[],
) {
  if (!Number.isFinite(time) || time < range.start || time >= range.end)
    return -1;
  if (typeof buckets === "number")
    return Math.min(
      buckets - 1,
      Math.floor(((time - range.start) * buckets) / (range.end - range.start)),
    );
  let low = 0,
    high = buckets.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (buckets[middle].end <= time) low = middle + 1;
    else high = middle;
  }
  return low < buckets.length && buckets[low].start <= time ? low : -1;
}
/** Takes a number of equal buckets, or ordered windows from timeBuckets. */
export function aggregateSamples(
  points: readonly Sample[],
  range: TimeWindow,
  buckets: number | readonly TimeWindow[],
  method: Aggregation,
) {
  verify(range);
  const length = typeof buckets === "number" ? buckets : buckets.length;
  if (!Number.isInteger(length) || length < 1 || length > maxBuckets)
    throw new RangeError("Use 1–10000 buckets.");
  const bins = Array.from({ length }, () => ({
    count: 0,
    total: 0,
    min: Infinity,
    max: -Infinity,
  }));
  for (const { time, value } of points) {
    const index = bucketAt(time, range, buckets);
    if (index < 0 || value === null || !Number.isFinite(value)) continue;
    const bin = bins[index];
    bin.count++;
    bin.total += value;
    bin.min = Math.min(bin.min, value);
    bin.max = Math.max(bin.max, value);
  }
  return bins.map((b) =>
    !b.count
      ? null
      : method === "sum"
        ? b.total
        : method === "average"
          ? b.total / b.count
          : b[method],
  );
}
export type AlertRule = {
  threshold: number;
  direction: "above" | "below";
  window: number;
  missing: "ignore" | "breach" | "recover";
  destination: string;
};
export function evaluateAlert(samples: (number | null)[], rule: AlertRule) {
  if (
    !Number.isFinite(rule.threshold) ||
    !Number.isInteger(rule.window) ||
    rule.window < 1
  )
    throw new RangeError("Invalid threshold or window.");
  let streak = 0;
  return samples.map((value) => {
    if (value == null || !Number.isFinite(value)) {
      if (rule.missing === "ignore") return "missing";
      streak = rule.missing === "breach" ? streak + 1 : 0;
    } else
      streak = (
        rule.direction === "above"
          ? value > rule.threshold
          : value < rule.threshold
      )
        ? streak + 1
        : 0;
    return streak >= rule.window ? "firing" : streak ? "pending" : "normal";
  });
}
