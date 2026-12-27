"use client";
import { useState } from "react";
import { Button } from "./primitives.js";
import {
  aggregateSamples,
  evaluateAlert,
  localTime,
  type AlertRule,
  type TimeRange,
  type MetricSeries,
  type Aggregation,
} from "./observability.js";
export type ChartPanelProps = {
  title: string;
  range: TimeRange;
  series: MetricSeries[];
  buckets?: number;
  aggregation?: Aggregation;
  annotations?: { time: number; label: string }[];
};
const format = (n: number | null) =>
  n === null
    ? "No sample"
    : n.toLocaleString("en-US", { maximumFractionDigits: 3 });
const colors = [
  "#218e73",
  "#d68623",
  "#5286d9",
  "#cc596b",
  "#9764cb",
  "#5b99a3",
];
function Chart({
  title,
  range,
  series,
  buckets = 24,
  aggregation = "average",
  annotations = [],
}: ChartPanelProps) {
  const [cursor, setCursor] = useState(0),
    [table, setTable] = useState(false);
  const selected = Math.min(cursor, buckets - 1);
  const unit = series[0].unit;
  const data = series.flatMap((s, i) => {
    const color = s.tone
      ? "var(--nf-" + s.tone + ")"
      : colors[i % colors.length];
    const current = {
      name: s.label,
      color,
      prior: false,
      values: aggregateSamples(s.points, range, buckets, aggregation),
    };
    return range.comparison
      ? [
          current,
          {
            ...current,
            name: s.label + " · comparison",
            prior: true,
            values: aggregateSamples(
              s.points,
              range.comparison,
              buckets,
              aggregation,
            ),
          },
        ]
      : [current];
  });
  const values = data
    .flatMap((s) => s.values)
    .filter((n): n is number => n !== null);
  const min = values.reduce((a, b) => Math.min(a, b), 0),
    max = values.reduce((a, b) => Math.max(a, b), 0);
  const y = (v: number) => 145 - (135 * (v - min)) / (max - min || 1);
  const indices = Array.from({ length: buckets }, (_, i) => i);
  const timestamp = (i: number, w: { start: number; end: number } = range) =>
    w.start + Math.floor(((w.end - w.start) * i) / buckets);
  const stamp = (i: number, w: { start: number; end: number } = range) =>
    localTime(timestamp(i, w), range.zone).replace("T", " ");
  const notes = (i: number) =>
    annotations
      .filter(
        (a) =>
          Math.floor(
            ((a.time - range.start) * buckets) / (range.end - range.start),
          ) === i,
      )
      .map((a) => a.label)
      .join(", ");
  const xStep = 800 / buckets;
  const width = xStep / (data.length + 0.25);
  const readout = (i: number) =>
    [
      stamp(i),
      ...data.map(
        (s) =>
          s.name +
          " " +
          format(s.values[i]) +
          (s.values[i] === null ? "" : " " + unit),
      ),
      notes(i),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <div className="nf-stack nf-chart">
      <div className="nf-row">
        <strong>
          {title} · {unit}
        </strong>
        <span className="nf-muted">
          {aggregation} · {range.zone}
        </span>
        <Button aria-pressed={table} onClick={() => setTable(!table)}>
          {table ? "Hide table" : "Show table"}
        </Button>
      </div>
      <div className="nf-row">
        {data.map((s, i) => (
          <span key={i} className="nf-key">
            <i style={{ background: s.color, opacity: s.prior ? 0.45 : 1 }} />
            {s.name}
          </span>
        ))}
      </div>
      {range.comparison && (
        <div className="nf-muted">
          Comparison · {stamp(0, range.comparison)} –{" "}
          {stamp(buckets, range.comparison)}
        </div>
      )}
      {!values.length && <span role="status">No samples in this period</span>}
      <div
        className="nf-plot"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setCursor(
            Math.max(
              0,
              Math.min(
                buckets - 1,
                Math.floor(((e.clientX - box.left) * buckets) / box.width),
              ),
            ),
          );
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 800 155"
          preserveAspectRatio="none"
        >
          {[0, 0.5, 1].map((t) => (
            <line
              key={t}
              x1="0"
              x2="800"
              y1={10 + t * 135}
              y2={10 + t * 135}
              stroke="var(--nf-line)"
            />
          ))}
          <rect
            x={selected * xStep}
            y="0"
            width={xStep}
            height="155"
            fill="var(--nf-tint)"
          />
          {indices.map(
            (i) =>
              notes(i) && (
                <line
                  key={i}
                  x1={(i + 0.5) * xStep}
                  x2={(i + 0.5) * xStep}
                  y1="0"
                  y2="150"
                  stroke="currentColor"
                  strokeDasharray="3 3"
                />
              ),
          )}
          {data.map((s, j) =>
            s.values.map((v, i) =>
              v === null ? null : (
                <rect
                  key={i + "-" + j}
                  x={i * xStep + width * (j + 0.12)}
                  y={Math.min(y(0), y(v))}
                  width={width * 0.88}
                  height={Math.max(2, Math.abs(y(0) - y(v)))}
                  fill={s.color}
                  opacity={s.prior ? 0.45 : 1}
                />
              ),
            ),
          )}
        </svg>
        <small>{format(max)}</small>
        <small>{format(min)}</small>
      </div>
      <div className="nf-axis">
        <span>{stamp(0)}</span>
        <span>{stamp(buckets)}</span>
      </div>
      <input
        type="range"
        min="0"
        max={buckets - 1}
        aria-label={"Inspect " + title + " " + unit}
        value={selected}
        aria-valuetext={readout(selected)}
        onChange={(e) => setCursor(+e.target.value)}
      />
      <output>{readout(selected)}</output>
      {table && (
        <div className="nf-overflow" tabIndex={0}>
          <table aria-label={title + " " + unit}>
            <thead>
              <tr>
                <th scope="col">Time</th>
                {range.comparison && <th scope="col">Comparison time</th>}
                {data.map((s, i) => (
                  <th key={i} scope="col">
                    {s.name} ({unit})
                  </th>
                ))}
                <th scope="col">Annotation</th>
              </tr>
            </thead>
            <tbody>
              {indices.map((i) => (
                <tr key={i}>
                  <th scope="row" title={new Date(timestamp(i)).toISOString()}>
                    {stamp(i)}
                  </th>
                  {range.comparison && <td>{stamp(i, range.comparison)}</td>}
                  {data.map((s, j) => (
                    <td key={j}>{format(s.values[i])}</td>
                  ))}
                  <td>{notes(i)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export function ChartPanel(props: ChartPanelProps) {
  const units = Array.from(new Set(props.series.map((s) => s.unit)));
  return (
    <div className="nf-box nf-stack nf-observe">
      {!units.length
        ? "No matching series"
        : units.map((unit) => (
            <Chart
              key={unit}
              {...props}
              series={props.series.filter((s) => s.unit === unit)}
            />
          ))}
    </div>
  );
}
export type MetricsExplorerProps = ChartPanelProps;
export function MetricsExplorer(props: MetricsExplorerProps) {
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [aggregate, setAggregate] = useState<Aggregation>(
      props.aggregation ?? "average",
    );
  const dimensions = Array.from(
    new Set(props.series.flatMap((s) => Object.keys(s.dimensions || {}))),
  );
  const series = props.series.filter((s) =>
    dimensions.every((k) => !filters[k] || s.dimensions?.[k] === filters[k]),
  );
  return (
    <div className="nf-stack">
      <div className="nf-box nf-row nf-observe">
        <label>
          Aggregation{" "}
          <select
            value={aggregate}
            onChange={(e) => setAggregate(e.target.value as Aggregation)}
          >
            {["average", "sum", "min", "max"].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        {dimensions.map((k) => (
          <label key={k}>
            {k}{" "}
            <select
              value={filters[k] || ""}
              onChange={(e) => setFilters({ ...filters, [k]: e.target.value })}
            >
              <option value="">All</option>
              {Array.from(
                new Set(props.series.map((s) => s.dimensions?.[k])),
              ).map((v) => v && <option key={v}>{v}</option>)}
            </select>
          </label>
        ))}
      </div>
      <ChartPanel {...props} series={series} aggregation={aggregate} />
    </div>
  );
}

export type AlertRuleEditorProps = {
  query: string;
  samples: (number | null)[];
  initial: AlertRule;
  onSave: (rule: AlertRule) => Promise<void>;
};
function destinationValid(value: string) {
  if (/^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/.test(value)) return true;
  if (!/^https:\/\/[^\s]+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !!url.hostname
    );
  } catch {
    return false;
  }
}
export function AlertRuleEditor({
  query,
  samples,
  initial,
  onSave,
}: AlertRuleEditorProps) {
  const [rule, setRule] = useState(initial),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  function update(change: Partial<AlertRule>) {
    setRule({ ...rule, ...change });
    setStatus("");
  }
  const valid =
    Number.isFinite(rule.threshold) &&
    Number.isInteger(rule.window) &&
    rule.window > 0;
  const results = valid ? evaluateAlert(samples, rule) : [];
  async function submit() {
    if (!valid || !destinationValid(rule.destination)) {
      setStatus(
        "Enter a valid threshold, positive window and email or HTTPS destination.",
      );
      return;
    }
    setBusy(true);
    try {
      await onSave(rule);
      setStatus("Rule saved");
    } catch {
      setStatus("Save failed. Check the destination and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="nf-box nf-stack nf-observe">
      <code>{query}</code>
      <fieldset disabled={busy} className="nf-row">
        <legend>Evaluation</legend>
        <label>
          Direction{" "}
          <select
            value={rule.direction}
            onChange={(e) =>
              update({ direction: e.target.value as AlertRule["direction"] })
            }
          >
            <option>above</option>
            <option>below</option>
          </select>
        </label>
        <label>
          Threshold{" "}
          <input
            type="number"
            step="any"
            value={Number.isNaN(rule.threshold) ? "" : rule.threshold}
            onChange={(e) => update({ threshold: e.target.valueAsNumber })}
          />
        </label>
        <label>
          Window (samples){" "}
          <input
            type="number"
            min={1}
            value={Number.isNaN(rule.window) ? "" : rule.window}
            onChange={(e) => update({ window: e.target.valueAsNumber })}
          />
        </label>
        <label>
          Missing data{" "}
          <select
            value={rule.missing}
            onChange={(e) =>
              update({ missing: e.target.value as AlertRule["missing"] })
            }
          >
            <option>ignore</option>
            <option>breach</option>
            <option>recover</option>
          </select>
        </label>
        <label>
          Destination{" "}
          <input
            value={rule.destination}
            onChange={(e) => update({ destination: e.target.value })}
          />
        </label>
      </fieldset>
      {valid && (
        <>
          <div className="nf-row">
            {results.map((state, i) => (
              <span key={i} className="nf-chip" data-result={state}>
                {samples[i] ?? "—"} · {state}
              </span>
            ))}
          </div>
          <div>
            Fire after {rule.window} consecutive samples {rule.direction}{" "}
            {rule.threshold}. Recover on the first sample{" "}
            {rule.direction === "above" ? "at or below" : "at or above"}{" "}
            {rule.threshold}. Missing samples{" "}
            {rule.missing === "ignore"
              ? "leave the count unchanged"
              : rule.missing === "recover"
                ? "reset the count"
                : "count as breaches"}
            .
          </div>
        </>
      )}
      <div>
        <Button tone="primary" isLoading={busy} onClick={submit}>
          Save rule
        </Button>
      </div>
      <span role="status">{status}</span>
    </div>
  );
}
