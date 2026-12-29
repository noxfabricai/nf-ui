"use client";
import { useId, useState, type CSSProperties } from "react";
import * as english from "./catalog.js";
import {
  Bars,
  Lines,
  Patterns,
  slotStyle,
  Swatch,
  type ChartMode,
} from "./chart-marks.js";
import { formatDate } from "./format-message.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button } from "./primitives.js";
import {
  aggregateSamples,
  evaluateAlert,
  localTime,
  timeBuckets,
  type AlertRule,
  type Granularity,
  type Sample,
  type TimeBucket,
  type TimeRange,
  type TimeWindow,
  type MetricSeries,
  type Aggregation,
} from "./observability.js";
import { rootAttributes, splitRoot, type RootProps } from "./root.js";
import { formatAxis, formatMeasure, formatValue } from "./value-format.js";
export type { ChartMode } from "./chart-marks.js";
/** How bucket times are written. Exact times stay on hover. */
export type TimeFormat = "time" | "dateTime" | "date" | "month";
export type ChartSpan = { start: number; end: number; label: string };
export type ChartPanelProps = RootProps & {
  title: string;
  range: TimeRange;
  series: MetricSeries[];
  /** Bars, lines with gaps for missing values, or filled lines. */
  mode?: ChartMode;
  /** Puts the bars of one period on top of each other. Only for bars. */
  stacked?: boolean;
  /** Number of equal buckets. Not used with granularity. */
  buckets?: number;
  /** Calendar buckets in the zone of the range, in place of equal ones. */
  granularity?: Granularity;
  aggregation?: Aggregation;
  /** Defaults to the granularity, or to the exact time for equal buckets. */
  timeFormat?: TimeFormat;
  /**
   * Time up to which the data is complete. Buckets that end later are marked as
   * partial, like the ones that the range cuts off.
   */
  completeThrough?: number;
  annotations?: { time: number; label: string }[];
  /** Periods to mark, such as estimated values. */
  spans?: ChartSpan[];
  /**
   * Gives each series its own pattern, or dash and marker, next to its color.
   * Only turn it off when color is not needed to tell the series apart.
   */
  differentiate?: boolean;
  /** The table and the values below the chart keep the names without it. */
  legend?: "top" | "bottom" | "none";
  /** Height of the plot in pixels. */
  height?: number;
  messages?: MessageOverrides<"ChartPanel">;
};
const timeFormats: Record<TimeFormat, Intl.DateTimeFormatOptions> = {
  time: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  dateTime: {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  },
  date: { year: "numeric", month: "short", day: "numeric" },
  month: { year: "numeric", month: "short" },
};
const granularityFormats: Record<Granularity, TimeFormat> = {
  minute: "dateTime",
  hour: "dateTime",
  day: "date",
  week: "date",
  month: "month",
};
const inset = 10;
function equalBuckets({ start, end }: TimeWindow, count: number): TimeBucket[] {
  const edge = (i: number) => start + Math.floor(((end - start) * i) / count);
  return Array.from({ length: count }, (_, i) => ({
    start: edge(i),
    end: edge(i + 1),
    partial: false,
  }));
}
function Chart({
  title,
  range,
  series,
  mode = "bar",
  stacked = false,
  buckets = 24,
  granularity,
  aggregation = "average",
  timeFormat = granularity && granularityFormats[granularity],
  completeThrough = Infinity,
  annotations = [],
  spans = [],
  differentiate = true,
  legend = "top",
  height: givenHeight = 150,
  messages,
}: ChartPanelProps) {
  const { t, locale } = useCopy("ChartPanel", english.ChartPanel, messages);
  const id = "nf" + useId().replace(/\W/g, "") + "-";
  const [cursor, setCursor] = useState(0),
    [table, setTable] = useState(false);
  const { unit } = series[0];
  const valueFormat = series.find((s) => s.format)?.format;
  const numberLocale = locale ?? "en-US";
  const format = (n: number | null) =>
    n === null ? t("noSample") : formatValue(n, valueFormat, numberLocale);
  const measure = (n: number | null) =>
    n === null
      ? t("noSample")
      : formatMeasure(n, { format: valueFormat, unit }, numberLocale);
  const axis = (n: number) =>
    valueFormat ? formatAxis(n, valueFormat, numberLocale) : format(n);

  const split = (window: TimeWindow) =>
    granularity
      ? timeBuckets(window, granularity, range.zone)
      : equalBuckets(window, buckets);
  const windows = split(range);
  const priorWindows = range.comparison ? split(range.comparison) : [];
  // Two calendar periods can differ in length, such as February and March.
  const count = Math.max(windows.length, priorWindows.length);
  const indices = Array.from({ length: count }, (_, i) => i);
  const selected = Math.min(cursor, count - 1);
  const aggregate = (points: Sample[], window: TimeWindow) => {
    const values = aggregateSamples(
      points,
      window,
      granularity ? (window === range ? windows : priorWindows) : buckets,
      aggregation,
    );
    return indices.map((i) => values[i] ?? null);
  };
  const data = series.flatMap((s, i) => {
    const style = slotStyle(s.slot ?? i);
    const current = {
      name: s.label,
      color: s.tone ? "var(--nf-" + s.tone + ")" : style.color,
      variant: differentiate ? style.variant : 0,
      prior: false,
      values: aggregate(s.points, range),
    };
    return range.comparison
      ? [
          current,
          {
            ...current,
            name: t("comparisonSeries", { series: s.label }),
            prior: true,
            values: aggregate(s.points, range.comparison),
          },
        ]
      : [current];
  });
  const isStacked = stacked && mode === "bar";
  const values = data
    .flatMap((s) => s.values)
    .filter((n): n is number => n !== null);
  const totals = isStacked
    ? indices.flatMap((i) =>
        [true, false].flatMap((prior) =>
          [Math.min, Math.max].map((side) =>
            data.reduce(
              (sum, s) =>
                s.prior === prior ? sum + side(0, s.values[i] ?? 0) : sum,
              0,
            ),
          ),
        ),
      )
    : values;
  const min = totals.reduce((a, b) => Math.min(a, b), 0),
    max = totals.reduce((a, b) => Math.max(a, b), 0);
  const height = Math.max(60, givenHeight),
    bottom = height - inset;
  const y = (v: number) =>
    bottom - ((height - 2 * inset) * (v - min)) / (max - min || 1);

  const stamp = (time: number) =>
    timeFormat || locale
      ? formatDate(
          time,
          numberLocale,
          timeFormat
            ? { timeZone: range.zone, ...timeFormats[timeFormat] }
            : {
                timeZone: range.zone,
                dateStyle: "medium",
                timeStyle: "medium",
              },
        )
      : localTime(time, range.zone).replace("T", " ");
  const startOf = (bucket?: TimeBucket) =>
    bucket ? stamp(bucket.start) : t("outsidePeriod");
  // A calendar bucket names a whole day or month, so the last one ends the axis.
  const lastOf = (all: TimeBucket[]) => {
    const last = all[all.length - 1];
    return stamp(granularity ? last.start : last.end);
  };
  const isPartial = (i: number) =>
    !!windows[i] &&
    (windows[i].partial ||
      (windows[i].start < range.end && windows[i].end > completeThrough));
  const annotated = (i: number) =>
    annotations.filter(({ time }) => {
      if (granularity)
        return windows[i] && time >= windows[i].start && time < windows[i].end;
      const share = (time - range.start) / (range.end - range.start);
      return Math.floor(share * buckets) === i;
    });
  const spansOf = (i: number) =>
    spans.filter(
      (s) => windows[i] && s.start < windows[i].end && s.end > windows[i].start,
    );
  const notes = (i: number) =>
    [
      ...(isPartial(i) ? [t("partial")] : []),
      ...new Set([...spansOf(i), ...annotated(i)].map((note) => note.label)),
    ].join(", ");
  const spanLabels = [
    ...new Set(indices.flatMap((i) => spansOf(i).map((s) => s.label))),
  ];
  const xStep = 100 / count;
  const readout = (i: number) =>
    [
      startOf(windows[i]),
      ...data.map((s) => s.name + " " + measure(s.values[i])),
      notes(i),
    ]
      .filter(Boolean)
      .join(" · ");
  const limits = [axis(max), axis(min)];
  // Leaves room for long numbers, such as large amounts in some locales.
  const gutter = Math.max(48, 7 * Math.max(...limits.map((s) => s.length)) + 8);
  // With many series, one sample explains the comparison for all of them.
  const isShort = !!range.comparison && series.length > 3;
  const key = (
    <div className="nf-row">
      {data.map(
        (s, i) =>
          !(isShort && s.prior) && (
            <span key={i} className="nf-key">
              <Swatch id={id} mark={s} mode={mode} />
              {s.name}
            </span>
          ),
      )}
      {isShort && (
        <span className="nf-key">
          <Swatch
            id={id}
            mode={mode}
            mark={{
              color: "var(--nf-sub)",
              variant: 0,
              prior: true,
              values: [],
            }}
          />
          {t("comparison")}
        </span>
      )}
      {indices.some(isPartial) && (
        <span className="nf-key">
          <i className="nf-partial-key" />
          {t("partial")}
        </span>
      )}
      {spanLabels.map((label) => (
        <span key={label} className="nf-key">
          <i className="nf-span-key" />
          {label}
        </span>
      ))}
    </div>
  );
  return (
    <div
      className="nf-stack nf-chart"
      style={
        {
          "--nf-gutter": gutter + "px",
          "--nf-plot": height + "px",
        } as CSSProperties
      }
    >
      <div className="nf-row">
        <strong>
          {title} · {unit}
        </strong>
        <span className="nf-muted">
          {t(aggregation)} · {range.zone}
        </span>
        <Button aria-pressed={table} onClick={() => setTable(!table)}>
          {t("showTable")}
        </Button>
      </div>
      {legend === "top" && key}
      {range.comparison && (
        <div className="nf-muted">
          {t("comparison")} · {stamp(range.comparison.start)} –{" "}
          {lastOf(priorWindows)}
        </div>
      )}
      {!values.length && <span role="status">{t("noSamples")}</span>}
      <div
        className="nf-plot"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setCursor(
            Math.max(
              0,
              Math.min(
                count - 1,
                Math.floor(((e.clientX - box.left) * count) / box.width),
              ),
            ),
          );
        }}
      >
        <svg aria-hidden="true">
          <Patterns id={id} />
          {[inset, height / 2, bottom].map((at) => (
            <line
              key={at}
              x1="0"
              x2="100%"
              y1={at}
              y2={at}
              stroke="var(--nf-line)"
            />
          ))}
          <rect
            x={selected * xStep + "%"}
            y="0"
            width={xStep + "%"}
            height={height}
            fill="var(--nf-tint)"
          />
          {min < 0 && (
            <line
              x1="0"
              x2="100%"
              y1={y(0)}
              y2={y(0)}
              stroke="var(--nf-control-edge)"
            />
          )}
          {indices.map(
            (i) =>
              annotated(i).length > 0 && (
                <line
                  key={i}
                  x1={(i + 0.5) * xStep + "%"}
                  x2={(i + 0.5) * xStep + "%"}
                  y1="0"
                  y2={height - 5}
                  stroke="currentColor"
                  strokeDasharray="3 3"
                />
              ),
          )}
          {mode === "bar" ? (
            <Bars
              id={id}
              marks={data}
              count={count}
              y={y}
              stacked={isStacked}
            />
          ) : (
            <Lines
              id={id}
              marks={data}
              count={count}
              y={y}
              height={height}
              filled={mode === "area"}
              marked={differentiate && data.length > 1}
              selected={selected}
            />
          )}
          {indices.map(
            (i) =>
              isPartial(i) && (
                <rect
                  key={i}
                  x={i * xStep + "%"}
                  y="1"
                  width={xStep + "%"}
                  height={height - 6}
                  fill="none"
                  stroke="var(--nf-control-edge)"
                  strokeDasharray="4 3"
                />
              ),
          )}
          {indices.map(
            (i) =>
              spansOf(i).length > 0 && (
                <rect
                  key={i}
                  x={i * xStep + "%"}
                  y={height - 3}
                  width={xStep + "%"}
                  height="3"
                  fill="var(--nf-control-edge)"
                />
              ),
          )}
        </svg>
        <small>{limits[0]}</small>
        <small>{limits[1]}</small>
      </div>
      <div className="nf-axis">
        <span>{stamp(range.start)}</span>
        <span>{lastOf(windows)}</span>
      </div>
      <input
        type="range"
        min="0"
        max={count - 1}
        aria-label={t("inspect", { chart: title + " " + unit })}
        value={selected}
        aria-valuetext={readout(selected)}
        onChange={(e) => setCursor(+e.target.value)}
      />
      {/* The slider speaks the same values. */}
      <output aria-live="off">{readout(selected)}</output>
      {legend === "bottom" && key}
      {table && (
        <div className="nf-overflow" tabIndex={0}>
          <table aria-label={title + " " + unit}>
            <thead>
              <tr>
                <th scope="col">{t("time")}</th>
                {range.comparison && <th scope="col">{t("comparisonTime")}</th>}
                {data.map((s, i) => (
                  <th key={i} scope="col">
                    {s.name} ({unit})
                  </th>
                ))}
                <th scope="col">{t("annotation")}</th>
              </tr>
            </thead>
            <tbody>
              {indices.map((i) => (
                <tr key={i}>
                  <th
                    scope="row"
                    title={
                      windows[i] && new Date(windows[i].start).toISOString()
                    }
                  >
                    {startOf(windows[i])}
                  </th>
                  {range.comparison && <td>{startOf(priorWindows[i])}</td>}
                  {data.map((s, j) => (
                    <td key={j} title={s.values[i]?.toString()}>
                      {format(s.values[i])}
                    </td>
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
export function ChartPanel(allProps: ChartPanelProps) {
  const [host, props] = splitRoot(allProps);
  const { t } = useCopy("ChartPanel", english.ChartPanel, props.messages);
  const units = Array.from(new Set(props.series.map((s) => s.unit)));
  return (
    <div {...rootAttributes(host, "chart-panel", "nf-box nf-stack nf-observe")}>
      {!units.length
        ? t("noSeries")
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
export type MetricsExplorerProps = Omit<ChartPanelProps, "messages"> & {
  /** Text of the filters. The chart uses the text of ChartPanel. */
  messages?: MessageOverrides<"MetricsExplorer">;
};
export function MetricsExplorer({
  messages,
  ...allProps
}: MetricsExplorerProps) {
  const [host, props] = splitRoot(allProps);
  const { t } = useCopy("MetricsExplorer", english.MetricsExplorer, messages);
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [aggregate, setAggregate] = useState<Aggregation>(
      props.aggregation ?? "average",
    );
  const dimensions = Array.from(
    new Set(props.series.flatMap((s) => Object.keys(s.dimensions || {}))),
  );
  // Each series keeps its color and pattern when others are filtered out.
  const seen: Record<string, number> = {};
  const series = props.series
    .map((s) => {
      const position = seen[s.unit] ?? 0;
      seen[s.unit] = position + 1;
      return { ...s, slot: s.slot ?? position };
    })
    .filter((s) =>
      dimensions.every((k) => !filters[k] || s.dimensions?.[k] === filters[k]),
    );
  return (
    <div {...rootAttributes(host, "metrics-explorer", "nf-stack")}>
      <div className="nf-box nf-row nf-observe">
        <label>
          {t("aggregation")}{" "}
          <select
            value={aggregate}
            onChange={(e) => setAggregate(e.target.value as Aggregation)}
          >
            {(["average", "sum", "min", "max"] as const).map((a) => (
              <option key={a} value={a}>
                {t(a)}
              </option>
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
              <option value="">{t("all")}</option>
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

export type AlertRuleEditorProps = RootProps & {
  query: string;
  samples: (number | null)[];
  initial: AlertRule;
  onSave: (rule: AlertRule) => Promise<void>;
  messages?: MessageOverrides<"AlertRuleEditor">;
};
const missingSummary = {
  ignore: "missingIgnore",
  breach: "missingBreach",
  recover: "missingRecover",
} as const;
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
  messages,
  ...host
}: AlertRuleEditorProps) {
  const { t, number } = useCopy(
    "AlertRuleEditor",
    english.AlertRuleEditor,
    messages,
  );
  const [rule, setRule] = useState(initial),
    [status, setStatus] = useState<"" | "invalid" | "saved" | "saveFailed">(""),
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
      setStatus("invalid");
      return;
    }
    setBusy(true);
    try {
      await onSave(rule);
      setStatus("saved");
    } catch {
      setStatus("saveFailed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      {...rootAttributes(
        host,
        "alert-rule-editor",
        "nf-box nf-stack nf-observe",
      )}
    >
      <code>{query}</code>
      <fieldset disabled={busy} className="nf-row">
        <legend>{t("evaluation")}</legend>
        <label>
          {t("direction")}{" "}
          <select
            value={rule.direction}
            onChange={(e) =>
              update({ direction: e.target.value as AlertRule["direction"] })
            }
          >
            <option value="above">{t("above")}</option>
            <option value="below">{t("below")}</option>
          </select>
        </label>
        <label>
          {t("threshold")}{" "}
          <input
            type="number"
            step="any"
            value={Number.isNaN(rule.threshold) ? "" : rule.threshold}
            onChange={(e) => update({ threshold: e.target.valueAsNumber })}
          />
        </label>
        <label>
          {t("window")}{" "}
          <input
            type="number"
            min={1}
            value={Number.isNaN(rule.window) ? "" : rule.window}
            onChange={(e) => update({ window: e.target.valueAsNumber })}
          />
        </label>
        <label>
          {t("missingData")}{" "}
          <select
            value={rule.missing}
            onChange={(e) =>
              update({ missing: e.target.value as AlertRule["missing"] })
            }
          >
            <option value="ignore">{t("ignore")}</option>
            <option value="breach">{t("breach")}</option>
            <option value="recover">{t("recover")}</option>
          </select>
        </label>
        <label>
          {t("destination")}{" "}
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
                {samples[i] == null ? "—" : number(samples[i])} · {t(state)}
              </span>
            ))}
          </div>
          <div>
            {t(rule.direction === "above" ? "fireAbove" : "fireBelow", {
              count: rule.window,
              threshold: rule.threshold,
            })}{" "}
            {t(rule.direction === "above" ? "recoverAbove" : "recoverBelow", {
              threshold: rule.threshold,
            })}{" "}
            {t(missingSummary[rule.missing])}
          </div>
        </>
      )}
      <div>
        <Button tone="primary" isLoading={busy} onClick={submit}>
          {t("save")}
        </Button>
      </div>
      <LiveMessage>{status && t(status)}</LiveMessage>
    </div>
  );
}
