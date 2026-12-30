"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import {
  Bars,
  Lines,
  Patterns,
  slotStyle,
  Swatch,
  type ChartMode,
} from "./chart-marks.js";
import { keepFocus } from "./focus.js";
import { formatDate, formatNumber } from "./format-message.js";
import { Field, Select, TextInput } from "./forms.js";
import { EmptyState } from "./layout.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import type { Translate } from "./model-messages.js";
import { Button, Skeleton, StatusIndicator } from "./primitives.js";
import {
  aggregateSamples,
  evaluateAlert,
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
export type TimeFormat = "time" | "date-time" | "date" | "month";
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
  /** The table and the tooltip keep the names without it. */
  legend?: "top" | "bottom" | "none";
  /** Height of the plot in pixels. */
  height?: number;
  /** Shows a placeholder until there are values, and keeps the old ones. */
  isLoading?: boolean;
  messages?: MessageOverrides<"ChartPanel">;
};
const timeFormats: Record<TimeFormat, Intl.DateTimeFormatOptions> = {
  time: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  "date-time": {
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
  minute: "date-time",
  hour: "date-time",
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
/** Round values that cover the data, with zero among them. */
function ticksFor(min: number, max: number, target: number, whole: boolean) {
  const raw = (max - min || 1) / target;
  const size = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10]
    .map((n) => +(n * size).toPrecision(3))
    .find((n) => n >= raw && (!whole || Number.isInteger(n)));
  step ??= whole ? 1 : raw;
  const from = Math.floor(min / step),
    to = Math.max(from + 1, Math.ceil(max / step));
  return {
    step,
    ticks: Array.from(
      { length: to - from + 1 },
      (_, i) => +((from + i) * step).toPrecision(12),
    ),
  };
}
const useChartCopy = (messages?: ChartPanelProps["messages"]) =>
  useCopy("ChartPanel", english.ChartPanel, messages);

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
  isLoading = false,
  table,
  hasOwnTitle,
  messages,
}: ChartPanelProps & {
  table: boolean;
  /** Names the unit when one panel has several charts. */
  hasOwnTitle: boolean;
}) {
  const { t, locale } = useChartCopy(messages);
  const id = "nf" + useId().replace(/\W/g, "") + "-";
  const slider = useRef<HTMLInputElement>(null);
  const [cursor, setCursor] = useState(0),
    [isInspecting, setInspecting] = useState(false);
  useEffect(() => {
    if (!isInspecting) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setInspecting(false);
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [isInspecting]);
  const { unit } = series[0];
  const valueFormat = series.find((s) => s.format)?.format;
  const numberLocale = locale ?? "en-US";
  const format = (n: number | null) =>
    n === null ? t("noSample") : formatValue(n, valueFormat, numberLocale);
  const measure = (n: number | null) =>
    n === null
      ? t("noSample")
      : formatMeasure(n, { format: valueFormat, unit }, numberLocale);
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
  const height = Math.max(60, givenHeight),
    bottom = height - inset;
  const { ticks, step } = ticksFor(
    totals.reduce((a, b) => Math.min(a, b), 0),
    totals.reduce((a, b) => Math.max(a, b), 0),
    Math.max(2, Math.min(5, Math.round(height / 40))),
    valueFormat?.type !== "percent" && values.every(Number.isInteger),
  );
  const min = ticks[0],
    max = ticks[ticks.length - 1];
  const axis = (n: number) =>
    valueFormat
      ? formatAxis(n, valueFormat, numberLocale)
      : formatNumber(n, numberLocale, {
          maximumFractionDigits: Math.min(
            20,
            Math.max(3, 1 - Math.floor(Math.log10(step))),
          ),
        });
  const y = (v: number) =>
    bottom - ((height - 2 * inset) * (v - min)) / (max - min);

  const hasSeconds = windows.some(({ start }) => start % 60000);
  const stamp = (time: number) =>
    formatDate(time, numberLocale, {
      timeZone: range.zone,
      ...(timeFormat
        ? timeFormats[timeFormat]
        : {
            ...timeFormats["date-time"],
            year: "numeric",
            ...(hasSeconds && { second: "2-digit" }),
          }),
    });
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
  const at = (selected + 0.5) * xStep;
  const isEmpty = !values.length;
  const inspect = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const share = (e.clientX - box.left) / box.width;
    setCursor(Math.max(0, Math.min(count - 1, Math.floor(share * count))));
    setInspecting(true);
  };
  const readout = (i: number) =>
    [
      startOf(windows[i]),
      ...data.map((s) => s.name + " " + measure(s.values[i])),
      notes(i),
    ]
      .filter(Boolean)
      .join(" · ");
  // Leaves room for long numbers, such as large amounts in some locales.
  const gutter = Math.max(
    32,
    7 * Math.max(...ticks.map((n) => axis(n).length)) + 10,
  );
  // With many series, one sample explains the comparison for all of them.
  const isShort = !!range.comparison && series.length > 3;
  const key = (
    <div className="nf-chart-legend">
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
      {hasOwnTitle && <strong>{unit}</strong>}
      {legend === "top" && key}
      {range.comparison && (
        <div className="nf-muted">
          {t("comparison")}: {stamp(range.comparison.start)} –{" "}
          {lastOf(priorWindows)}
        </div>
      )}
      {isEmpty && isLoading && <Skeleton className="nf-chart-skeleton" />}
      {/* A new empty state is announced. */}
      <div aria-live="polite">
        {isEmpty && !isLoading && (
          <EmptyState
            className="nf-chart-empty"
            title={t("noSamples")}
            description={t("noSamplesHint")}
          />
        )}
      </div>
      {!isEmpty && (
        <>
          <div
            className="nf-plot"
            // Mouse presses would move the focus away from the slider.
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              inspect(e);
              slider.current?.focus({ preventScroll: true });
            }}
            onPointerMove={inspect}
            onPointerLeave={() => {
              if (document.activeElement !== slider.current)
                setInspecting(false);
            }}
          >
            <svg aria-hidden="true">
              <Patterns id={id} />
              {ticks.map((n) => (
                <g key={n}>
                  <line
                    x1="0"
                    x2="100%"
                    y1={y(n)}
                    y2={y(n)}
                    stroke={n ? "var(--nf-line)" : "var(--nf-control-edge)"}
                    shapeRendering="crispEdges"
                  />
                  <text x="-8" y={y(n)} dy="0.35em" textAnchor="end">
                    {axis(n)}
                  </text>
                </g>
              ))}
              {isInspecting && (
                <rect
                  x={selected * xStep + "%"}
                  y="0"
                  width={xStep + "%"}
                  height={height}
                  fill="var(--nf-ink)"
                  opacity="0.08"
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
                  selected={isInspecting ? selected : -1}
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
            {/* Invisible, but it takes the keys and speaks the values. */}
            <input
              ref={slider}
              type="range"
              min="0"
              max={count - 1}
              aria-label={t("inspect", { chart: title + " " + unit })}
              value={selected}
              aria-valuetext={readout(selected)}
              onFocus={() => setInspecting(true)}
              onBlur={() => setInspecting(false)}
              onChange={(e) => {
                setCursor(+e.target.value);
                setInspecting(true);
              }}
            />
            {isInspecting && (
              <div
                aria-hidden="true"
                className="nf-chart-tooltip"
                data-side={at > 50 ? "start" : "end"}
                style={
                  {
                    "--nf-at": at + "%",
                    "--nf-half": xStep / 2 + "%",
                  } as CSSProperties
                }
              >
                <div>
                  <strong>{startOf(windows[selected])}</strong>
                  {range.comparison && (
                    <span className="nf-muted">
                      {t("comparison")}: {startOf(priorWindows[selected])}
                    </span>
                  )}
                  <dl>
                    {data.map((s, i) => (
                      <div key={i}>
                        <dt className="nf-key">
                          <Swatch id={id} mark={s} mode={mode} />
                          {s.name}
                        </dt>
                        <dd>{measure(s.values[selected])}</dd>
                      </div>
                    ))}
                  </dl>
                  {notes(selected) && (
                    <span className="nf-muted">{notes(selected)}</span>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="nf-axis">
            <span>{stamp(range.start)}</span>
            <span>{lastOf(windows)}</span>
          </div>
        </>
      )}
      {legend === "bottom" && key}
      {table && !isEmpty && (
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
function Panel({
  controls,
  ...allProps
}: ChartPanelProps & {
  /** Filters in the header. They also choose the aggregation. */
  controls?: ReactNode;
}) {
  const [host, props] = splitRoot(allProps);
  const { t } = useChartCopy(props.messages);
  const [table, setTable] = useState(false);
  const { title, series, range, isLoading = false } = props;
  const units = Array.from(new Set(series.map((s) => s.unit)));
  const hasValues = series.some((s) => s.points.length);
  return (
    <div
      {...rootAttributes(host, "chart-panel", "nf-box nf-stack nf-observe")}
      aria-busy={isLoading || host["aria-busy"]}
    >
      <div className="nf-chart-head">
        <div>
          <strong>
            {[title, ...(units.length === 1 ? units : [])].join(" · ")}
          </strong>
          <div className="nf-muted">
            {!controls && t(props.aggregation ?? "average") + " · "}
            {range.zone}
          </div>
        </div>
        <LiveMessage className="nf-muted">
          {isLoading && t("loading")}
        </LiveMessage>
        {controls}
        {hasValues && (
          <Button aria-pressed={table} onClick={() => setTable(!table)}>
            {t("showTable")}
          </Button>
        )}
      </div>
      {units.map((unit) => (
        <Chart
          key={unit}
          {...props}
          table={table}
          hasOwnTitle={units.length > 1}
          series={series.filter((s) => s.unit === unit)}
        />
      ))}
      {!units.length &&
        (isLoading ? (
          <Skeleton className="nf-chart-skeleton" />
        ) : (
          <EmptyState className="nf-chart-empty" title={t("noSeries")} />
        ))}
    </div>
  );
}
export function ChartPanel(props: ChartPanelProps) {
  return <Panel {...props} />;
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
      <Panel
        {...props}
        series={series}
        aggregation={aggregate}
        controls={
          <div className="nf-chart-filters">
            <label>
              {t("aggregation")}{" "}
              <Select
                value={aggregate}
                onChange={(e) => setAggregate(e.target.value as Aggregation)}
              >
                {(["average", "sum", "min", "max"] as const).map((a) => (
                  <option key={a} value={a}>
                    {t(a)}
                  </option>
                ))}
              </Select>
            </label>
            {dimensions.map((k) => (
              <label key={k}>
                {k}{" "}
                <Select
                  value={filters[k] || ""}
                  onChange={(e) =>
                    setFilters({ ...filters, [k]: e.target.value })
                  }
                >
                  <option value="">{t("all")}</option>
                  {Array.from(
                    new Set(props.series.map((s) => s.dimensions?.[k])),
                  ).map((v) => v && <option key={v}>{v}</option>)}
                </Select>
              </label>
            ))}
          </div>
        }
      />
    </div>
  );
}

export type AlertRuleEditorProps = RootProps & {
  query: string;
  samples: (number | null)[];
  defaultValue: AlertRule;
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
type AlertState = ReturnType<typeof evaluateAlert>[number];
/** The samples with their state, against the threshold. */
function Evaluation({
  samples,
  rule,
  label,
  number,
  t,
}: {
  samples: (number | null)[];
  rule: AlertRule;
  label: string;
  number: (value: number) => string;
  t: Translate<Pick<typeof english.AlertRuleEditor, AlertState>>;
}) {
  const states = evaluateAlert(samples, rule);
  const known = samples.filter((n): n is number => Number.isFinite(n));
  const low = known.reduce((a, b) => Math.min(a, b), rule.threshold),
    high = known.reduce((a, b) => Math.max(a, b), rule.threshold);
  const y = (n: number) => 56 - (48 * (n - low)) / (high - low || 1);
  return (
    <div className="nf-overflow" tabIndex={0} role="region" aria-label={label}>
      <ol className="nf-evaluation">
        {states.map((state, i) => {
          const value = Number.isFinite(samples[i]) ? samples[i] : null,
            next = samples[i + 1];
          return (
            <li key={i} data-result={state}>
              <svg aria-hidden="true">
                <line
                  x2="100%"
                  y1={y(rule.threshold)}
                  y2={y(rule.threshold)}
                  stroke="var(--nf-control-edge)"
                  strokeDasharray="4 3"
                />
                {value !== null && Number.isFinite(next) && (
                  <line
                    x1="50%"
                    x2="150%"
                    y1={y(value)}
                    y2={y(next!)}
                    stroke="var(--nf-control-edge)"
                    strokeWidth="1.5"
                  />
                )}
                {value !== null && <circle cx="50%" cy={y(value)} r="4" />}
              </svg>
              <strong>{value === null ? "—" : number(value)}</strong>{" "}
              <span>{t(state)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
const isWindow = (n: number) => Number.isInteger(n) && n > 0;
/** The fields to correct, in the order of the form. */
const problems = {
  threshold: (rule: AlertRule) => !Number.isFinite(rule.threshold),
  window: (rule: AlertRule) => !isWindow(rule.window),
  destination: (rule: AlertRule) => !destinationValid(rule.destination),
};
const problemText = {
  threshold: "invalidThreshold",
  window: "invalidWindow",
  destination: "invalidDestination",
} as const;
export function AlertRuleEditor({
  query,
  samples,
  defaultValue,
  onSave,
  messages,
  ...host
}: AlertRuleEditorProps) {
  const { t, number } = useCopy(
    "AlertRuleEditor",
    english.AlertRuleEditor,
    messages,
  );
  const root = useRef<HTMLDivElement>(null);
  const [rule, setRule] = useState(defaultValue),
    [status, setStatus] = useState<"" | "saved" | "saveFailed">(""),
    [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false);
  function update(change: Partial<AlertRule>) {
    setRule({ ...rule, ...change });
    setStatus("");
  }
  const invalid = (["threshold", "window", "destination"] as const).filter(
    (name) => problems[name](rule),
  );
  const error = (name: keyof typeof problems) =>
    checked && invalid.includes(name) ? t(problemText[name]) : undefined;
  const canEvaluate = !problems.threshold(rule) && !problems.window(rule);
  async function submit() {
    setChecked(true);
    if (invalid.length) {
      root.current
        ?.querySelector<HTMLElement>(`[data-field="${invalid[0]}"]`)
        ?.focus();
      return;
    }
    const used = document.activeElement as HTMLElement | null;
    await keepFocus(
      root.current,
      async () => {
        setBusy(true);
        try {
          await onSave(rule);
          setStatus("saved");
          setChecked(false);
        } catch {
          setStatus("saveFailed");
        } finally {
          setBusy(false);
        }
      },
      () => used,
    );
  }
  return (
    <div
      {...rootAttributes(
        host,
        "alert-rule-editor",
        "nf-box nf-sections nf-observe",
      )}
      ref={root}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement))
          return;
        e.preventDefault();
        submit();
      }}
    >
      <div className="nf-section">
        <code>{query}</code>
      </div>
      <div className="nf-section nf-alert-groups">
        <fieldset disabled={busy}>
          <legend>{t("condition")}</legend>
          <Field label={t("direction")}>
            <Select
              value={rule.direction}
              onChange={(e) =>
                update({ direction: e.target.value as AlertRule["direction"] })
              }
            >
              <option value="above">{t("above")}</option>
              <option value="below">{t("below")}</option>
            </Select>
          </Field>
          <Field label={t("threshold")} error={error("threshold")}>
            <TextInput
              type="number"
              step="any"
              data-field="threshold"
              value={Number.isNaN(rule.threshold) ? "" : rule.threshold}
              onChange={(e) => update({ threshold: e.target.valueAsNumber })}
            />
          </Field>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>{t("windowGroup")}</legend>
          <Field label={t("window")} error={error("window")}>
            <TextInput
              type="number"
              min={1}
              data-field="window"
              value={Number.isNaN(rule.window) ? "" : rule.window}
              onChange={(e) => update({ window: e.target.valueAsNumber })}
            />
          </Field>
          <Field label={t("missingData")}>
            <Select
              value={rule.missing}
              onChange={(e) =>
                update({ missing: e.target.value as AlertRule["missing"] })
              }
            >
              <option value="ignore">{t("ignore")}</option>
              <option value="breach">{t("breach")}</option>
              <option value="recover">{t("recover")}</option>
            </Select>
          </Field>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>{t("notification")}</legend>
          <Field label={t("destination")} error={error("destination")}>
            <TextInput
              data-field="destination"
              value={rule.destination}
              onChange={(e) => update({ destination: e.target.value })}
            />
          </Field>
        </fieldset>
      </div>
      {canEvaluate && (
        <div className="nf-section">
          <div className="nf-chart-head">
            <strong>{t("evaluation")}</strong>
            <span className="nf-key">
              <svg
                aria-hidden="true"
                className="nf-line-key"
                viewBox="0 0 26 12"
              >
                <path
                  d="M0 6h26"
                  stroke="var(--nf-control-edge)"
                  strokeDasharray="4 3"
                />
              </svg>
              {t("threshold")} {number(rule.threshold)}
            </span>
          </div>
          {samples.length > 0 && (
            <Evaluation
              samples={samples}
              rule={rule}
              label={t("evaluation")}
              number={number}
              t={t}
            />
          )}
          <div className="nf-supporting">
            {t(rule.direction === "above" ? "fireAbove" : "fireBelow", {
              count: rule.window,
              threshold: rule.threshold,
            })}{" "}
            {t(rule.direction === "above" ? "recoverAbove" : "recoverBelow", {
              threshold: rule.threshold,
            })}{" "}
            {t(missingSummary[rule.missing])}
          </div>
        </div>
      )}
      <div className="nf-section nf-alert-foot">
        <LiveMessage>
          {status && (
            <StatusIndicator status={status === "saved" ? "success" : "danger"}>
              {t(status)}
            </StatusIndicator>
          )}
        </LiveMessage>
        <Button tone="primary" isLoading={busy} onClick={submit}>
          {t("save")}
        </Button>
      </div>
    </div>
  );
}
