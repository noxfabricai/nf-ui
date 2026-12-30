import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  TimeRangePicker,
  ChartPanel,
  MetricsExplorer,
  AlertRuleEditor,
  LiveLogViewer,
  TraceWaterfall,
  ServiceTopology,
  JSONInspector,
  EventTimeline,
  MessageInspector,
  Button,
  Checkbox,
  Field,
  Select,
} from "@noxfabric/ui";
import { encodeTimeRange, decodeTimeRange } from "@noxfabric/ui/models";
import { Demo } from "../../next/Demo.tsx";
const minute = 60000;
const start = Date.UTC(2026, 2, 8, 6);
const initial = {
  start,
  end: start + 120 * minute,
  zone: "UTC",
  comparison: { start: start - 120 * minute, end: start },
};
const services = ["Gateway", "Delivery", "Storage", "Queue"].map(
  (label, i) => ({
    label,
    id: label.toLowerCase(),
    requestsPerSecond: [912, 738, 186, 152][i],
    failurePercent: [0.2, 4.8, 0, 0.7][i],
    latencyMs: [22, 382, 8, 110][i],
    tracesHref: "?service=" + label.toLowerCase() + "#TraceWaterfall",
  }),
);
const edges = [
  { from: "gateway", to: "delivery" },
  { from: "gateway", to: "storage" },
  { from: "delivery", to: "queue" },
];
const spans = [
  { id: "gateway", label: "Gateway", start: 0, durationMs: 486 },
  {
    id: "storage",
    parentId: "gateway",
    label: "Storage",
    start: 12,
    durationMs: 98,
  },
  {
    id: "delivery",
    parentId: "gateway",
    label: "Delivery",
    start: 72,
    durationMs: 382,
    failed: true,
  },
  {
    id: "queue",
    parentId: "delivery",
    label: "Queue",
    start: 105,
    durationMs: 110,
  },
  {
    id: "callback",
    parentId: "other",
    label: "Callback",
    start: 360,
    durationMs: 110,
  },
].map((s) => ({
  ...s,
  metadata: {
    span: s.id,
    region: "eu-west",
    result: s.failed ? "timeout" : "ok",
  },
  logsHref: "?service=" + s.id + "#LiveLogViewer",
}));
const events = ["Accepted", "Queued", "Bounced"].map((label, i) => ({
  id: "evt-" + i,
  time: start + (i === 2 ? 1400 : 0),
  label,
  correlationId: "msg_481",
  payload: { event: label, sequence: i, recipient: "alex@example.org" },
  status: i === 2 ? "danger" : "success",
}));
const message = {
  id: "msg_481",
  subject: "Confirm your email",
  from: "hello@example.com",
  to: "alex@example.org",
  headers: "Subject: Confirm your email\nX-Region: eu-west",
  reason:
    "550 5.1.1 · Mailbox unavailable. Verify the recipient before retrying.",
  requestId: "req_481",
  tone: "warning",
  status: "Bounced",
};
const first = {
  id: "initial",
  requestId: "req_02",
  time: start + 2000,
  code: 503,
  durationMs: 240,
  response: { error: "Service unavailable" },
  payload: { type: "message.bounced", attempt: 1 },
};
const day = 24 * 60 * minute;
const month = { start: Date.UTC(2026, 1, 23), end: Date.UTC(2026, 2, 9) };
const hitRate = ["Frankfurt", "Virginia", "Tokyo"].map((label, i) => ({
  id: label,
  label,
  unit: "%",
  format: { type: "percent", scale: "ratio", maximumFractionDigits: 1 },
  points: Array.from({ length: 14 }, (_, n) => ({
    time: month.start + n * day,
    value:
      i === 1 && n === 6
        ? null
        : 0.86 - i * 0.17 + 0.07 * Math.sin(n * 0.8 + i * 1.7),
  })),
}));
function DailyDemo() {
  const [mode, setMode] = useState("line"),
    [legend, setLegend] = useState("top"),
    [state, setState] = useState("ready");
  return (
    <Demo
      controls={
        <>
          <Field label="Chart type">
            <Select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="bar">Bars</option>
              <option value="line">Lines</option>
              <option value="area">Areas</option>
            </Select>
          </Field>
          <Field label="Legend">
            <Select value={legend} onChange={(e) => setLegend(e.target.value)}>
              <option value="top">Top</option>
              <option value="bottom">Bottom</option>
              <option value="none">None</option>
            </Select>
          </Field>
          <Field label="Data">
            <Select value={state} onChange={(e) => setState(e.target.value)}>
              <option value="ready">Loaded</option>
              <option value="refresh">Refreshing</option>
              <option value="loading">Loading</option>
              <option value="empty">Empty</option>
            </Select>
          </Field>
        </>
      }
    >
      <ChartPanel
        title="Cache hit rate"
        range={{ ...month, zone: "UTC" }}
        granularity="day"
        mode={mode}
        legend={legend}
        height={200}
        completeThrough={month.end - day / 2}
        isLoading={state === "loading" || state === "refresh"}
        series={
          state === "ready" || state === "refresh"
            ? hitRate
            : hitRate.map((s) => ({ ...s, points: [] }))
        }
      />
    </Demo>
  );
}
function SeriesDemo({ name }) {
  const [range, setRange] = useState(initial);
  const [error, setError] = useState("");
  useEffect(() => {
    if (name !== "TimeRangePicker") return;
    function read() {
      try {
        const p = new URLSearchParams(location.search);
        setRange(p.has("from") ? decodeTimeRange(p.toString()) : initial);
        setError("");
      } catch {
        setError("Invalid range in URL. Choose a new period.");
      }
    }
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [name]);
  const series = ["East", "West"].map((region, index) => ({
    id: region,
    label: region,
    unit: "req/s",
    dimensions: { Region: region },
    points: Array.from({ length: 48 }, (_, i) => ({
      time: start + (i - 24) * 5 * minute,
      value:
        i === 24
          ? 0
          : i === 26
            ? null
            : Math.round(
                36 +
                  16 * Math.cos(i * 0.45 + index) +
                  index * 12 +
                  (i > 24 ? 15 : 0),
              ),
    })),
  }));
  const Chart = name === "MetricsExplorer" ? MetricsExplorer : ChartPanel;
  const view = (
    <div className="wide nf-stack">
      {name === "TimeRangePicker" && (
        <>
          <TimeRangePicker
            value={range}
            onChange={(next) => {
              const url = new URL(location.href);
              url.searchParams.delete("compareFrom");
              url.searchParams.delete("compareTo");
              for (const [k, v] of new URLSearchParams(encodeTimeRange(next)))
                url.searchParams.set(k, v);
              url.hash = "TimeRangePicker";
              history.pushState(null, "", url);
              setRange(next);
              setError("");
            }}
          />
          {error && <div role="alert">{error}</div>}
          <span>Sample data covers 04:00–08:00 UTC on March 8, 2026.</span>
        </>
      )}
      <Chart
        title="Request volume"
        range={range}
        buckets={24}
        annotations={[{ time: start + 60 * minute, label: "Deployment" }]}
        series={series}
      />
    </div>
  );
  if (name !== "ChartPanel") return view;
  return (
    <div className="demo nf-stack">
      <div className="demo-frame">{view}</div>
      <DailyDemo />
    </div>
  );
}
const trail =
  " · the upstream service closed the connection before it sent a response, so the gateway tried the next healthy replica in the same region and kept the original request ID for the trace";
function Logs({ service }) {
  const sink = useRef(null),
    counter = useRef(0);
  const [stream, setStream] = useState(false),
    [long, setLong] = useState(false);
  const emit = useCallback(
    (n) => {
      sink.current?.append(
        Array.from({ length: n }, () => {
          const i = counter.current++;
          return {
            id: String(i),
            time: start + i * 1000,
            level: i % 4 === 3 ? "WARN" : "INFO",
            message:
              (service || services[i % 4].label) +
              " · " +
              (i % 4 === 3 ? "Retry requested" : "Request accepted") +
              (long ? " · request " + i : "") +
              // Long messages wrap, so the records differ in height.
              (long && i % 10 === 9 ? trail : ""),
            data: { request: "req_" + i, region: "East" },
          };
        }),
      );
    },
    [service, long],
  );
  useEffect(() => {
    if (!stream) return;
    const timer = setInterval(() => emit(1), 800);
    return () => clearInterval(timer);
  }, [stream, emit]);
  const subscribe = useCallback(
    (next) => {
      sink.current = next;
      // Reconnecting goes on with a few new records.
      emit(long && !counter.current ? 10000 : 6);
      return () => {
        sink.current = null;
      };
    },
    [emit, long],
  );
  return (
    <Demo
      controls={
        <>
          <Button aria-pressed={stream} onClick={() => setStream(!stream)}>
            {stream ? "Stop stream" : "Start stream"}
          </Button>
          <Button onClick={() => emit(30)}>Stream 30 entries</Button>
          <Button
            aria-pressed={long}
            onClick={() => {
              counter.current = 0;
              setLong(!long);
            }}
          >
            10,000 entries
          </Button>
          <Button
            onClick={() => {
              sink.current?.disconnected();
              sink.current = null;
            }}
          >
            Disconnect
          </Button>
        </>
      }
    >
      <LiveLogViewer
        key={String(long)}
        capacity={long ? 10000 : 20}
        subscribe={subscribe}
      />
    </Demo>
  );
}
function DeliveryDemo() {
  const [manage, setManage] = useState(false),
    [fail, setFail] = useState(false),
    [suppressed, setSuppressed] = useState(false);
  const count = useRef(1);
  return (
    <Demo
      controls={
        <Checkbox
          label="Simulate replay failure"
          checked={fail}
          onChange={(e) => setFail(e.target.checked)}
        />
      }
    >
      <MessageInspector
        message={{ ...message, suppressed }}
        events={events}
        attempts={[first]}
        urlKey="deliveryEvent"
        onManageSuppression={() => setManage(true)}
        onReplay={async () => {
          if (fail) throw Error();
          const n = ++count.current;
          return {
            ...first,
            id: "replay-" + n,
            requestId: "req_replay_" + n,
            code: 200,
            time: start + n * 2000,
            durationMs: 62,
            response: { received: true },
            payload: { ...first.payload, attempt: n },
          };
        }}
      />
      {manage && (
        <div className="nf-row">
          {message.to}
          <Button
            onClick={() => {
              setSuppressed(!suppressed);
              setManage(false);
            }}
          >
            {suppressed ? "Remove suppression" : "Suppress address"}
          </Button>
          <Button onClick={() => setManage(false)}>Cancel</Button>
        </div>
      )}
    </Demo>
  );
}
export function ObservabilityPreview({ name }) {
  const [service, setService] = useState(""),
    [mode, setMode] = useState("Sample");
  useEffect(() => {
    if (name === "TraceWaterfall" || name === "LiveLogViewer")
      setService(new URLSearchParams(location.search).get("service") || "");
  }, [name]);
  switch (name) {
    case "TimeRangePicker":
    case "MetricsExplorer":
    case "ChartPanel":
      return <SeriesDemo name={name} />;
    case "LiveLogViewer":
      return <Logs key={service} service={service} />;
    case "TraceWaterfall":
      return (
        <div className="wide nf-stack">
          {service && (
            <Button onClick={() => setService("")}>Clear service filter</Button>
          )}
          <TraceWaterfall
            spans={
              service
                ? spans.filter(
                    (s) => s.id === service || s.parentId === service,
                  )
                : spans
            }
          />
        </div>
      );
    case "ServiceTopology":
      return <ServiceTopology services={services} edges={edges} />;
    case "EventTimeline":
      return (
        <div className="nf-box wide">
          <EventTimeline
            urlKey="timelineEvent"
            events={[
              ...events,
              {
                id: "evt-3",
                label: "Retry",
                time: start + 3000,
                correlationId: "req_02",
                payload: { attempt: 2 },
              },
            ]}
          />
        </div>
      );
    case "MessageInspector":
      return <DeliveryDemo />;
    case "JSONInspector":
      return (
        <Demo
          controls={["Sample", "Malformed", "Oversized"].map((m) => (
            <Button
              key={m}
              size="small"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m}
            </Button>
          ))}
        >
          <JSONInspector
            key={mode}
            value={
              mode === "Sample"
                ? {
                    request: { id: "req_481", token: "private-demo-value" },
                    "edge.route": ["East", "West"],
                  }
                : mode === "Malformed"
                  ? "{"
                  : "x".repeat(1025)
            }
            parseText={mode !== "Sample"}
            maxBytes={1024}
            redact={(obj) => ({
              ...obj,
              request: { ...obj.request, token: "[redacted]" },
            })}
          />
        </Demo>
      );
    case "AlertRuleEditor":
      return (
        <AlertRuleEditor
          query="delivery.latency.p95 · ms"
          defaultValue={{
            threshold: 200,
            direction: "above",
            window: 2,
            missing: "ignore",
            destination: "ops@example.com",
          }}
          samples={[160, 215, null, 284, 235, 178]}
          onSave={async (rule) =>
            sessionStorage.setItem("demo-rule", JSON.stringify(rule))
          }
        />
      );
  }
}
