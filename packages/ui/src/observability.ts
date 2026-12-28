import { modelError, timeErrors } from "./model-messages.js";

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
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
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

export type Sample = { time: number; value: number | null };
export type Aggregation = "sum" | "average" | "max" | "min";
export type MetricSeries = {
  id: string;
  label: string;
  unit: string;
  points: Sample[];
  dimensions?: Record<string, string>;
  tone?: "success" | "warning" | "danger" | "info";
};
export function aggregateSamples(
  points: Sample[],
  range: TimeWindow,
  buckets: number,
  method: Aggregation,
) {
  verify(range);
  if (!Number.isInteger(buckets) || buckets < 1 || buckets > 10000)
    throw new RangeError("Use 1–10000 buckets.");
  const bins = Array.from({ length: buckets }, () => ({
    count: 0,
    total: 0,
    min: Infinity,
    max: -Infinity,
  }));
  for (const { time, value } of points) {
    if (
      !Number.isFinite(time) ||
      time < range.start ||
      time >= range.end ||
      value === null ||
      !Number.isFinite(value)
    )
      continue;
    const bin =
      bins[
        Math.min(
          buckets - 1,
          Math.floor(
            ((time - range.start) * buckets) / (range.end - range.start),
          ),
        )
      ];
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
