/**
 * Sample data, checks and generated code of the playgrounds. There is no JSX
 * here, so that a test can type-check the code that visitors copy.
 */
const start = Date.UTC(2026, 2, 8, 6);
const log = (id, seconds, level, message, data) => ({
  id,
  time: start + seconds * 1000,
  level,
  message,
  ...(data && { data }),
});
const span = (id, parentId, label, from, durationMs, metadata, failed) => ({
  id,
  ...(parentId && { parentId }),
  label,
  start: from,
  durationMs,
  ...(failed && { failed }),
  metadata,
});
const service = {
  service: "billing-api",
  replicas: 2,
  region: "eu-west-1",
  image: "registry.example.com/billing-api:4.18.2",
  env: { LOG_LEVEL: "info", TIMEOUT_MS: 3000, API_TOKEN: "sample-a" },
};

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value !== "";
/** The first problem of a list of records, or nothing. */
function checkList(value, { fields, limit, extra }) {
  if (!Array.isArray(value)) return "Use a list of records: [ … ]";
  if (value.length > limit) return `Use at most ${limit} records.`;
  const ids = new Set();
  for (const [i, record] of value.entries()) {
    const at = `Record ${i + 1}`;
    if (!isObject(record)) return `${at} must be an object.`;
    if (!isText(record.id)) return `${at} needs an id with text.`;
    if (ids.has(record.id)) return `${at} repeats the id ${record.id}.`;
    ids.add(record.id);
    for (const [name, type] of Object.entries(fields))
      if (type === "text" ? !isText(record[name]) : !Number.isFinite(record[name]))
        return `${at} needs a ${name} with ${type === "text" ? "text" : "a number"}.`;
    const problem = extra?.(record);
    if (problem) return `${at} ${problem}`;
  }
}

/** Object keys without quotes, as people write them. */
const literal = (value) =>
  JSON.stringify(value, null, 2).replace(
    /^(\s*)"([A-Za-z_$][\w$]*)":/gm,
    "$1$2:",
  );
const wrap = (name, type, data, jsx) => ({ theme, density }) =>
  `"use client"

import "@noxfabric/ui/styles.css"
import { Theme, ${name}${type} } from "@noxfabric/ui"

${data}

export function Example() {
  return (
    <Theme theme="${theme}" density="${density}">
      ${jsx}
    </Theme>
  )
}`;

export const playgrounds = [
  {
    id: "Log-playground",
    title: "Log playground",
    component: "LiveLogViewer",
    summary: "Follow a stream, pause it, search it and open a record.",
    description:
      "Send records to LiveLogViewer. Search highlights matches, and opening a record pauses the view while new records keep arriving.",
    hint: "Each record has an id, a time in milliseconds, a level and a message. Data is optional.",
    stream: true,
    samples: [
      {
        name: "Failed deployment",
        data: [
          log("1", 0, "info", "Deployment dep_7Q2 started", { version: "4.18.2", replicas: 3 }),
          log("2", 4, "info", "Pulled image billing-api:4.18.2"),
          log("3", 9, "warn", "Readiness probe failed, attempt 1 of 3", { path: "/healthz", status: 503 }),
          log("4", 14, "warn", "Readiness probe failed, attempt 2 of 3", { path: "/healthz", status: 503 }),
          log("5", 19, "error", "Database connection refused", { host: "db-1.internal", port: 5432 }),
          log("6", 21, "error", "Deployment dep_7Q2 rolled back", { restored: "4.18.1" }),
        ],
      },
      {
        name: "Email delivery",
        data: [
          log("1", 0, "info", "Accepted msg_481 for alex@example.org"),
          log("2", 1, "info", "Queued msg_481 in eu-west"),
          log("3", 3, "warn", "Deferred by the mailbox provider", { code: 421, retryInSeconds: 60 }),
          log("4", 63, "info", "Delivered msg_481", { attempts: 2, durationMs: 412 }),
        ],
      },
      { name: "No records", data: [] },
    ],
    check: (value) =>
      checkList(value, {
        limit: 500,
        fields: { time: "number", level: "text", message: "text" },
        extra: ({ time }) =>
          Math.abs(time) > 8.64e15 && "has a time outside the supported range.",
      }),
    code: ({ data, live, ...theme }) =>
      wrap(
        "LiveLogViewer",
        ", type LogEntry, type LogSink",
        `const records: LogEntry[] = ${literal(data)}

// Replace this with your log stream. Keep the function outside the component.
function subscribe(sink: LogSink) {
  sink.append(records)
${
  live
    ? `  let sent = 0
  const timer = setInterval(() => {
    const record = records[sent % records.length]
    if (record)
      sink.append([{ ...record, id: "live-" + sent++, time: Date.now() }])
  }, 1000)
  return () => clearInterval(timer)`
    : "  return () => {}"
}
}`,
        "<LiveLogViewer subscribe={subscribe} />",
      )(theme),
  },
  {
    id: "Trace-playground",
    title: "Trace playground",
    component: "TraceWaterfall",
    summary: "See nested and failed spans on one time scale.",
    description:
      "Change the spans of a request in TraceWaterfall. Children sit below their parent, failed spans stand out, and each span shows its metadata.",
    hint: "Each span has an id, a label, a start and a durationMs. A parentId nests it.",
    samples: [
      {
        name: "Slow checkout",
        data: [
          span("gateway", "", "POST /checkout", 0, 486, { region: "eu-west", status: 504 }, true),
          span("auth", "gateway", "Verify session", 8, 31, { cache: "hit" }),
          span("cart", "gateway", "Load cart", 42, 58, { items: 3 }),
          span("payment", "gateway", "Charge card", 104, 380, { provider: "sample-pay", attempt: 2 }, true),
          span("retry", "payment", "Retry with backoff", 256, 224, { waitMs: 150 }, true),
        ],
      },
      {
        name: "Parallel queries",
        data: [
          span("page", "", "GET /dashboard", 0, 142, { status: 200 }),
          span("usage", "page", "Query usage", 12, 96, { rows: 1440 }),
          span("quota", "page", "Query quotas", 12, 44, { rows: 12 }),
          span("events", "page", "Query events", 13, 118, { rows: 50 }),
        ],
      },
      { name: "No spans", data: [] },
    ],
    check: (value) =>
      checkList(value, {
        limit: 500,
        fields: { label: "text", start: "number", durationMs: "number" },
        extra: ({ parentId, durationMs }) =>
          durationMs < 0
            ? "needs a durationMs of 0 or more."
            : parentId !== undefined &&
              !isText(parentId) &&
              "has a parentId without text.",
      }),
    code: ({ data, ...theme }) =>
      wrap(
        "TraceWaterfall",
        ", type TraceSpan",
        `const spans: TraceSpan[] = ${literal(data)}`,
        "<TraceWaterfall spans={spans} />",
      )(theme),
  },
  {
    id: "Diff-playground",
    title: "Diff playground",
    component: "DiffViewer",
    summary: "Compare two configurations with secrets masked.",
    description:
      "Edit either side of a configuration in DiffViewer. Keys are sorted first, so moving one is not a change, and values with sensitive names stay hidden.",
    hint: "Use an object with a before and an after configuration.",
    samples: [
      {
        name: "Scale a service",
        data: {
          before: service,
          after: {
            ...service,
            replicas: 4,
            image: "registry.example.com/billing-api:4.19.0",
            env: { ...service.env, TIMEOUT_MS: 5000 },
          },
        },
      },
      {
        name: "Firewall rules",
        data: {
          before: { policy: "deny", allow: ["10.0.0.0/16"] },
          after: {
            policy: "deny",
            allow: ["10.0.0.0/16", "192.0.2.0/24"],
            logging: { enabled: true, sampleRate: 0.1 },
          },
        },
      },
      { name: "No changes", data: { before: service, after: service } },
    ],
    check: (value) =>
      isObject(value) && isObject(value.before) && isObject(value.after)
        ? undefined
        : "Use an object with before and after, and an object for each.",
    code: ({ data, ...theme }) =>
      wrap(
        "DiffViewer",
        "",
        `const before = ${literal(data.before)}

const after = ${literal(data.after)}`,
        "<DiffViewer before={before} after={after} />",
      )(theme),
  },
];

/** The value of the editor, or the reason that it cannot be shown. */
export function readData(playground, text) {
  if (text.length > 100000) return { error: "Use less than 100,000 characters." };
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: "This is not valid JSON. Check the quotes and commas." };
  }
  const error = playground.check(data);
  return error ? { error } : { data };
}
