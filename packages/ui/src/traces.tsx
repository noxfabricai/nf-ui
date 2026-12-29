"use client";
import { useState, type CSSProperties } from "react";
import * as english from "./catalog.js";
import { Select } from "./forms.js";
import { Links, placeNodes } from "./graph-marks.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { StatusIndicator } from "./primitives.js";
import { JSONInspector, type JSONInspectorProps } from "./payload.js";
import { rootAttributes, type RootProps } from "./root.js";
export type TraceSpan = {
  id: string;
  parentId?: string;
  label: string;
  start: number;
  durationMs: number;
  failed?: boolean;
  metadata?: unknown;
  logsHref?: string;
};
export type TraceWaterfallProps = RootProps & {
  spans: TraceSpan[];
  onSelect?: (span: TraceSpan) => void;
  redact?: JSONInspectorProps["redact"];
  messages?: MessageOverrides<"TraceWaterfall">;
};
function orderSpans(spans: TraceSpan[]) {
  const children = new Map<string, TraceSpan[]>(),
    seen = new Set<string>(),
    ids = new Set(spans.map((s) => s.id));
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  for (const s of sorted)
    if (s.parentId) {
      if (!children.has(s.parentId)) children.set(s.parentId, []);
      children.get(s.parentId)!.push(s);
    }
  const rows: { span: TraceSpan; depth: number; orphan: boolean }[] = [];
  for (const root of [
    ...sorted.filter((s) => !s.parentId || !ids.has(s.parentId)),
    ...sorted,
  ]) {
    const stack = [{ span: root, depth: 0 }];
    while (stack.length) {
      const { span, depth } = stack.pop()!;
      if (seen.has(span.id)) continue;
      seen.add(span.id);
      rows.push({ span, depth, orphan: !!span.parentId && !depth });
      const nested = children.get(span.id) || [];
      for (let i = nested.length - 1; i >= 0; i--)
        stack.push({ span: nested[i], depth: depth + 1 });
    }
  }
  return rows;
}
/** Round times for the ruler, about four for each width of the panel. */
function ruler(total: number, zoom: number) {
  if (!total) return { step: 0, ticks: [0] };
  const least = total / (4 * zoom),
    unit = 10 ** Math.floor(Math.log10(least));
  const step = unit * ([1, 2, 5].find((n) => n * unit >= least) ?? 10);
  const ticks = Array.from({ length: Math.floor(total / step) + 1 }, (_, i) =>
    Number((i * step).toPrecision(12)),
  );
  return { step, ticks };
}
export function TraceWaterfall({
  spans,
  onSelect,
  redact,
  messages,
  ...host
}: TraceWaterfallProps) {
  const { t } = useCopy("TraceWaterfall", english.TraceWaterfall, messages);
  const [zoom, setZoom] = useState(1),
    [id, setId] = useState("");
  const rows = orderSpans(
    spans.filter(
      (s) =>
        Number.isFinite(s.start) &&
        Number.isFinite(s.durationMs) &&
        s.durationMs >= 0,
    ),
  );
  if (!rows.length)
    return (
      <div {...rootAttributes(host, "trace-waterfall", "nf-blank")}>
        {t("empty")}
      </div>
    );
  const start = rows.reduce((n, r) => Math.min(n, r.span.start), Infinity),
    end = rows.reduce(
      (n, r) => Math.max(n, r.span.start + r.span.durationMs),
      -Infinity,
    );
  const total = end - start,
    active = rows.find((r) => r.span.id === id)?.span ?? rows[0].span;
  const { step, ticks } = ruler(total, zoom);
  const time = (value: number) => t("duration", { value: +value.toFixed(2) });
  const percent = (value: number) => (100 * value) / (total || 1) + "%";
  return (
    <div
      {...rootAttributes(
        host,
        "trace-waterfall",
        "nf-box nf-sections nf-observe",
      )}
    >
      <div className="nf-section">
        <div className="nf-bar">
          <strong>
            {t("trace")} · {time(total)}
          </strong>
          <span className="nf-muted nf-spacer">
            {t("spans", { count: rows.length })}
          </span>
          <label>
            {t("zoom")}
            <Select value={zoom} onChange={(e) => setZoom(+e.target.value)}>
              {[1, 2, 4, 8].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </Select>
          </label>
        </div>
        <div
          className="nf-overflow"
          tabIndex={0}
          role="region"
          aria-label={t("trace")}
        >
          <div
            className="nf-trace-content"
            style={
              {
                width: zoom * 100 + "%",
                "--nf-tick": step ? percent(step) : "100%",
              } as CSSProperties
            }
          >
            <div className="nf-span nf-ruler">
              <b>{t("span")}</b>
              <div>
                {ticks.map((tick) => (
                  <span key={tick} style={{ left: percent(tick) }}>
                    {t("duration", { value: tick })}
                  </span>
                ))}
              </div>
              <b>{t("took")}</b>
            </div>
            {rows.map(({ span, depth, orphan }) => (
              <button
                type="button"
                className="nf-span"
                key={span.id}
                aria-pressed={active.id === span.id}
                onClick={() => {
                  setId(span.id);
                  onSelect?.(span);
                }}
              >
                <span
                  className="nf-span-name"
                  style={
                    depth
                      ? ({ "--nf-depth": Math.min(8, depth) } as CSSProperties)
                      : undefined
                  }
                >
                  {span.label}
                  {orphan && (
                    <span className="nf-muted">{" · " + t("detached")}</span>
                  )}
                  {span.failed && (
                    <span className="nf-failed">{" · " + t("failed")}</span>
                  )}
                </span>
                <span className="nf-track">
                  <i
                    data-failed={span.failed || undefined}
                    style={{
                      left: percent(span.start - start),
                      width: percent(span.durationMs),
                    }}
                  />
                </span>
                <code>
                  {t("duration", { value: span.durationMs })}
                  <span className="nf-visually-hidden">
                    {" "}
                    {t("offset", { value: +(span.start - start).toFixed(2) })}
                  </span>
                </code>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="nf-section nf-span-detail nf-flat">
        <div className="nf-bar">
          <strong>{active.label}</strong>
          {active.failed && (
            <StatusIndicator size="small" status="danger">
              {t("failed")}
            </StatusIndicator>
          )}
          <span className="nf-muted nf-spacer">
            {t("start")} +{time(active.start - start)} · {t("took")}{" "}
            {time(active.durationMs)}
          </span>
          {active.logsHref && (
            <a href={active.logsHref}>{t("viewLogs")}</a>
          )}
        </div>
        {active.metadata !== undefined && (
          <JSONInspector
            key={active.id}
            value={active.metadata}
            redact={redact}
          />
        )}
      </div>
    </div>
  );
}

export type ServiceHealth = "healthy" | "degraded" | "unhealthy";
export type ServiceNode = {
  id: string;
  label: string;
  latencyMs: number;
  requestsPerSecond: number;
  failurePercent: number;
  tracesHref: string;
  /**
   * Shown on the service unless it is healthy. Defaults to degraded from 1%
   * failures and to unhealthy from 5%.
   */
  health?: ServiceHealth;
};
export type ServiceTopologyProps = RootProps & {
  services: ServiceNode[];
  edges: { from: string; to: string }[];
  onSelect?: (service: ServiceNode) => void;
  messages?: MessageOverrides<"ServiceTopology">;
};
const healthOf = ({ health, failurePercent }: ServiceNode): ServiceHealth =>
  health ??
  (failurePercent >= 5
    ? "unhealthy"
    : failurePercent >= 1
      ? "degraded"
      : "healthy");

export function ServiceTopology({
  services,
  edges,
  onSelect,
  messages,
  ...host
}: ServiceTopologyProps) {
  const { t } = useCopy("ServiceTopology", english.ServiceTopology, messages);
  const [id, setId] = useState("");
  const active = services.find((n) => n.id === id) ?? services[0];
  if (!active)
    return (
      <div {...rootAttributes(host, "service-topology")}>{t("empty")}</div>
    );
  const nodes = new Map(services.map((s) => [s.id, s]));
  const links = edges.filter((e) => nodes.has(e.from) && nodes.has(e.to));
  const targets = new Set<string>();
  const outgoing = new Map<string, string[]>();
  for (const { from, to } of links) {
    targets.add(to);
    const neighbors = outgoing.get(from);
    if (neighbors) neighbors.push(to);
    else outgoing.set(from, [to]);
  }
  const levels = new Map<string, number>();
  function visit(root: string) {
    const queue = [{ key: root, level: 0 }];
    for (let i = 0; i < queue.length; i++) {
      const { key, level } = queue[i];
      if (levels.has(key)) continue;
      levels.set(key, level);
      for (const to of outgoing.get(key) ?? [])
        queue.push({ key: to, level: level + 1 });
    }
  }
  for (const n of services) if (!targets.has(n.id)) visit(n.id);
  for (const n of services) if (!levels.has(n.id)) visit(n.id);
  const layout = placeNodes(levels);
  const summary = (s: ServiceNode) =>
    t("summary", { latency: s.latencyMs, rate: s.requestsPerSecond });
  const badge = (s: ServiceNode) => {
    const health = healthOf(s);
    return (
      health !== "healthy" && (
        <StatusIndicator
          size="small"
          status={health === "unhealthy" ? "danger" : "warning"}
        >
          {t(health)}
        </StatusIndicator>
      )
    );
  };
  const dependencies = (outgoing.get(active.id) ?? []).map(
    (id) => nodes.get(id)!.label,
  );
  return (
    <div
      {...rootAttributes(
        host,
        "service-topology",
        "nf-box nf-stack nf-observe",
      )}
    >
      <div
        className="nf-overflow"
        tabIndex={0}
        aria-label={t("graph")}
        role="region"
      >
        <div
          className="nf-map"
          style={{ width: layout.width, height: layout.height }}
        >
          <Links links={links} layout={layout} active={active.id} />
          {services.map((s) => {
            const { x, y } = layout.positions.get(s.id)!;
            return (
              <button
                type="button"
                key={s.id}
                style={{ left: x, top: y }}
                aria-pressed={active.id === s.id}
                data-health={healthOf(s)}
                onClick={() => {
                  setId(s.id);
                  onSelect?.(s);
                }}
              >
                <strong>{s.label}</strong>
                <span>{summary(s)}</span>
                <span>{t("failures", { percent: s.failurePercent })}</span>
                {badge(s)}
              </button>
            );
          })}
        </div>
      </div>
      <div className="nf-graph-detail" aria-live="polite">
        <div className="nf-facts">
          <strong>{active.label}</strong>
          {badge(active)}
          <span>{summary(active)}</span>
          <span>{t("failures", { percent: active.failurePercent })}</span>
        </div>
        <div className="nf-supporting">
          {dependencies.length
            ? t("calls", { services: dependencies.join(", ") })
            : t("noCalls")}{" "}
          · <a href={active.tracesHref}>{t("viewTraces")}</a>
        </div>
      </div>
    </div>
  );
}
