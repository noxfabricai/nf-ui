import type { Query } from "./adapter";
import { random } from "./shell/sample";
import type {
  LogEntry,
  Metrics,
  RequestSummary,
  Sample,
  Service,
  Span,
  TimeRange,
  TimeWindow,
  Trace,
} from "./types";

const second = 1000;
const minute = 60 * second;
const day = 24 * 60 * minute;

/** The services the sample session can read. */
export const services: Service[] = [
  { id: "edge-gateway", label: "Edge gateway" },
  { id: "checkout-api", label: "Checkout API" },
  { id: "payments-api", label: "Payments API" },
  { id: "inventory-api", label: "Inventory API" },
  { id: "orders-db", label: "Orders database" },
];

/*
 * The data is a function of the time, so a link to a range or to a correlation
 * ID shows the same records after a reload. One request starts in every slot.
 */
const slotSize = 10 * second;
/** The longest a request can take, including its last log record. */
const maxDuration = 4 * second;
/** Reads stop here, so a range of years stays fast. */
const maxSlots = 20_000;
const retention = 30 * day;

/** Payments fail more often for eight minutes in every forty. */
const isIncident = (time: number) => time % (40 * minute) < 8 * minute;

type Step = {
  service: string;
  label: string;
  /** Position of the caller in the list. */
  parent?: number;
  /** Share of the duration of the request. */
  from: number;
  to: number;
};
const routes: { route: string; duration: number; steps: Step[] }[] = [
  {
    route: "POST /checkout",
    duration: 420,
    steps: [
      { service: "edge-gateway", label: "POST /checkout", from: 0, to: 1 },
      { service: "checkout-api", label: "Create order", parent: 0, from: 0.04, to: 0.97 },
      { service: "inventory-api", label: "Reserve stock", parent: 1, from: 0.08, to: 0.3 },
      { service: "orders-db", label: "UPDATE stock", parent: 2, from: 0.12, to: 0.27 },
      { service: "payments-api", label: "Charge card", parent: 1, from: 0.33, to: 0.82 },
      { service: "orders-db", label: "INSERT order", parent: 1, from: 0.85, to: 0.94 },
    ],
  },
  {
    route: "GET /orders",
    duration: 90,
    steps: [
      { service: "edge-gateway", label: "GET /orders", from: 0, to: 1 },
      { service: "checkout-api", label: "List orders", parent: 0, from: 0.1, to: 0.94 },
      { service: "orders-db", label: "SELECT orders", parent: 1, from: 0.22, to: 0.85 },
    ],
  },
  {
    route: "GET /products",
    duration: 60,
    steps: [
      { service: "edge-gateway", label: "GET /products", from: 0, to: 1 },
      { service: "inventory-api", label: "List products", parent: 0, from: 0.12, to: 0.92 },
      { service: "orders-db", label: "SELECT products", parent: 1, from: 0.25, to: 0.8 },
    ],
  },
];

/** The request that started in a slot. */
function requestIn(slot: number) {
  const { next, pick } = random(((slot % 1_000_003) * 1_299_709) % 2_147_483_647 || 1);
  const start = slot * slotSize + Math.floor(next() * (slotSize - maxDuration));
  const { route, duration, steps } = pick(routes);
  const pays = steps.some((step) => step.service === "payments-api");
  const isFailed = next() < (pays && isIncident(start) ? 0.7 : 0.03);
  const total = Math.round(
    duration * (0.7 + next() * 0.9) * (isFailed ? 2.2 : 1),
  );
  // Without a payment, the database is what failed.
  const cause = pays ? 4 : steps.length - 1;
  const correlationId = "req_" + slot.toString(36);
  const spans = steps.map((step, index): Span => {
    const from = Math.round(step.from * total);
    let failed = false;
    if (isFailed)
      for (let at: number | undefined = cause; at !== undefined; at = steps[at].parent)
        failed ||= at === index;
    return {
      id: correlationId + "-" + index,
      parentId:
        step.parent === undefined
          ? undefined
          : correlationId + "-" + step.parent,
      service: step.service,
      label: step.service + " · " + step.label,
      start: from,
      durationMs: Math.round(step.to * total) - from,
      failed: failed || undefined,
      metadata: {
        correlationId,
        service: step.service,
        operation: step.label,
        region: "us-east-1",
        ...(isFailed && index === cause && { error: "Upstream timed out" }),
      },
    };
  });
  return { correlationId, route, start, duration: total, isFailed, cause, spans };
}
type SampleRequest = ReturnType<typeof requestIn>;

/** The requests that started in a range, newest first. */
function* requestsIn({ start, end }: TimeWindow, service?: string) {
  const now = Date.now();
  const last = Math.floor((Math.min(end, now) - 1) / slotSize);
  const first = Math.max(
    Math.floor(Math.max(start, now - retention) / slotSize),
    last - maxSlots,
  );
  for (let slot = last; slot >= first; slot--) {
    const request = requestIn(slot);
    if (request.start < start || request.start >= end) continue;
    if (!service || request.spans.some((span) => span.service === service))
      yield request;
  }
}

export function requests({
  service,
  range,
  limit,
}: Query & { limit: number }): RequestSummary[] {
  const rows: RequestSummary[] = [];
  const now = Date.now();
  for (const request of requestsIn(range, service)) {
    if (rows.length === limit) break;
    // A request is listed once it has an outcome.
    if (request.start + request.duration > now) continue;
    rows.push({
      correlationId: request.correlationId,
      time: new Date(request.start).toISOString(),
      route: request.route,
      outcome: request.isFailed ? "failed" : "succeeded",
      duration: request.duration,
    });
  }
  return rows;
}

export function trace(correlationId: string): Trace | null {
  const slot = parseInt(correlationId.replace(/^req_/, ""), 36);
  const now = Date.now();
  if (!(slot * slotSize > now - retention && slot * slotSize < now)) return null;
  const request = requestIn(slot);
  if (request.correlationId !== correlationId) return null;
  const { route, start, spans } = request;
  return { correlationId, route, start, spans };
}

/** What the spans of one request wrote. */
function logsOf(request: SampleRequest): LogEntry[] {
  const { correlationId, start, spans, cause, isFailed } = request;
  return spans.map((span, index) => {
    const service = span.service;
    const isCause = isFailed && index === cause;
    const time = start + span.start + span.durationMs;
    return {
      id: span.id,
      time,
      level: isCause ? "error" : span.failed ? "warn" : "info",
      message: `${span.label} ${isCause ? "timed out after" : "finished in"} ${span.durationMs} ms`,
      data: {
        correlationId,
        service,
        durationMs: span.durationMs,
        ...(isCause && { error: "Upstream timed out" }),
      },
    };
  });
}

/** Up to 200 records, oldest first. */
export function logs({
  service,
  range,
  correlationId,
}: Query & { correlationId?: string }): LogEntry[] {
  // A request that started before the range can write in it.
  const window = { start: range.start - maxDuration, end: range.end };
  const batch: LogEntry[] = [];
  const add = (request: SampleRequest) => {
    for (const entry of logsOf(request).reverse()) {
      const { service: writer } = entry.data as { service: string };
      if (entry.time < range.start || entry.time >= range.end) continue;
      if (!service || writer === service) batch.push(entry);
    }
  };
  if (correlationId) {
    if (trace(correlationId))
      add(requestIn(parseInt(correlationId.slice(4), 36)));
  } else
    for (const request of requestsIn(window, service)) {
      if (batch.length >= 200) break;
      add(request);
    }
  return batch.slice(0, 200).sort((a, b) => a.time - b.time);
}

export function metrics({
  service,
  range,
}: {
  service?: string;
  range: TimeRange;
}): Metrics {
  const share = service
    ? 1 - 0.17 * services.findIndex(({ id }) => id === service)
    : 1;
  // Fine samples on a fixed grid, so they fit buckets of any size and a
  // comparison that overlaps the range has every sample once.
  const step = Math.max(
    second,
    Math.ceil((range.end - range.start) / 600 / second) * second,
  );
  const times = new Set<number>();
  for (const window of [range, range.comparison]) {
    if (!window) continue;
    const end = Math.min(window.end, Date.now());
    const first = Math.max(window.start, end - 2_000 * step);
    for (let at = Math.ceil(first / step); at * step < end; at++)
      times.add(at * step);
  }
  const result: Record<keyof Metrics, Sample[]> = {
    succeeded: [],
    failed: [],
    median: [],
    p95: [],
  };
  for (const time of times) {
    const { next } = random(((time / second) % 1_000_003) * 1_297 + 1);
    // Busier in the afternoon, with a wave that shows in short ranges.
    const load =
      1 +
      0.4 * Math.sin((time / day) * 2 * Math.PI - 2.4) +
      0.12 * Math.sin((time / (17 * minute)) * 2 * Math.PI);
    const total = Math.round((step / second) * 38 * share * load * (0.9 + next() / 5));
    const isSlow = isIncident(time) && service !== "inventory-api";
    const failed = Math.round(total * (isSlow ? 0.09 : 0.006) * (0.7 + next() * 0.6));
    const median = Math.round((44 + load * 18) * share * (isSlow ? 1.3 : 1) + next() * 6);
    result.succeeded.push({ time, value: total - failed });
    result.failed.push({ time, value: failed });
    result.median.push({ time, value: median });
    result.p95.push({
      time,
      value: Math.round(median * (isSlow ? 6.2 : 3.4) + next() * 30),
    });
  }
  return result;
}
