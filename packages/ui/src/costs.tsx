"use client";
import { useState, type ReactNode } from "react";
import * as english from "./catalog.js";
import {
  costValue,
  matchCost,
  summarizeCosts,
  type CostEntry,
  type CostGroup,
  type CostRow,
  type CostView,
} from "./cost-models.js";
import { Checkbox, Field, Select } from "./forms.js";
import { formatDate } from "./format-message.js";
import { EmptyState, Notice, Panel } from "./layout.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { ChartPanel, type ChartMode } from "./metrics.js";
import type { Granularity, MetricSeries, TimeRange } from "./observability.js";
import { Button, Metric, StatusIndicator } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { DataTable, type Column } from "./table.js";
import { formatValue, type ValueFormat } from "./value-format.js";
export type { CostEntry, CostRow, CostView } from "./cost-models.js";

export type CostDimension = { id: string; label: string };
export type CostExport = {
  view: CostView;
  range: TimeRange;
  currency: string;
  /** The filtered costs by group and bucket. See costCsv in the models. */
  rows: CostRow[];
};
export type CostExplorerProps = RootProps & {
  title?: ReactNode;
  /** Costs of the period and of its comparison, already authorized. */
  entries: readonly CostEntry[];
  range: TimeRange;
  /** ISO 4217 code shared by every entry. */
  currency: string;
  /** Decimals for every amount. Defaults to the ones of the currency. */
  fractionDigits?: number;
  /** Defaults to service, region and project. */
  dimensions?: readonly CostDimension[];
  granularity?: Granularity;
  /** Time up to which costs have arrived. Later buckets are partial. */
  completeThrough?: number;
  mode?: ChartMode;
  /** Billing periods to choose from. The host supplies the range and entries. */
  periods?: readonly { id: string; label: string }[];
  period?: string;
  onPeriodChange?: (id: string) => void;
  /** Controls the grouping, filters and comparison, for example from a URL. */
  view?: CostView;
  defaultView?: Partial<CostView>;
  onViewChange?: (view: CostView) => void;
  /** Adds the export button. Check the permission again where the file is made. */
  onExport?: (request: CostExport) => void | Promise<void>;
  isLoading?: boolean;
  /** Shown above the last known costs when loading fails. */
  error?: ReactNode;
  onRetry?: () => void;
  messages?: MessageOverrides<"CostExplorer">;
};
/** The chart shows this many groups and adds up the rest. */
const chartGroups = 5;

export function CostExplorer({
  title,
  entries,
  range,
  currency,
  fractionDigits,
  dimensions: givenDimensions,
  granularity = "day",
  completeThrough,
  mode = "bar",
  periods,
  period,
  onPeriodChange,
  view: givenView,
  defaultView,
  onViewChange,
  onExport,
  isLoading = false,
  error,
  onRetry,
  messages,
  ...host
}: CostExplorerProps) {
  const { t, locale = "en-US" } = useCopy(
    "CostExplorer",
    english.CostExplorer,
    messages,
  );
  const dimensions: readonly CostDimension[] =
    givenDimensions ??
    (["service", "region", "project"] as const).map((id) => ({
      id,
      label: t(id),
    }));
  const [ownView, setOwnView] = useState<CostView>({
    groupBy: dimensions[0]?.id ?? "",
    filters: {},
    compare: !!range.comparison,
    ...defaultView,
  });
  const view = givenView ?? ownView;
  const [sort, setSort] = useState({ id: "net", ascending: false });
  const [exporting, setExporting] = useState<"" | "busy" | "done" | "failed">(
    "",
  );
  function change(next: Partial<CostView>) {
    const updated = { ...view, ...next };
    setOwnView(updated);
    setExporting("");
    onViewChange?.(updated);
  }

  const query = { range, granularity, completeThrough };
  const { groups, total, rows } = summarizeCosts(entries, { ...query, view });
  const comparison = view.compare ? range.comparison : undefined;
  const money: ValueFormat = { type: "currency", currency, fractionDigits };
  const amount = (value: number) => formatValue(value, money, locale);
  const nameOf = (id: string) => id || t("unassigned");
  const groupLabel =
    dimensions.find((d) => d.id === view.groupBy)?.label ?? view.groupBy;
  const date = (time: number) =>
    formatDate(time, locale, { timeZone: range.zone, dateStyle: "medium" });
  const difference = ({ current, previous }: CostGroup) =>
    current.net - (previous?.net ?? 0);
  const changeText = (group: CostGroup) => {
    const delta = difference(group),
      before = group.previous?.net ?? 0;
    const signed = (delta > 0 ? "+" : "") + amount(delta);
    if (before <= 0) return signed;
    const share = formatValue(
      delta / before,
      { type: "percent", scale: "ratio", maximumFractionDigits: 1 },
      locale,
    );
    return t("changeWithShare", {
      amount: signed,
      share: (delta > 0 ? "+" : "") + share,
    });
  };

  // Ranks come from the unfiltered costs, so a filter never recolors a group.
  const ranks = new Map(
    summarizeCosts(entries, {
      ...query,
      view: { ...view, filters: {} },
    }).groups.map((group, i) => [group.id, i]),
  );
  const charted =
    groups.length > chartGroups + 1 ? groups.slice(0, chartGroups) : groups;
  const rest = new Set(groups.slice(charted.length).map((g) => g.id));
  const matching = entries.filter((entry) => matchCost(entry, view.filters));
  const seriesOf = (
    id: string,
    label: string,
    slot: number,
    includes: (group: string) => boolean,
  ): MetricSeries => ({
    id,
    label,
    slot,
    unit: currency,
    format: money,
    points: matching
      .filter((entry) => includes(costValue(entry, view.groupBy)))
      .map(({ time, amount }) => ({ time, value: amount })),
  });
  const series = [
    ...charted.map(({ id }) => {
      const rank = ranks.get(id) ?? 0;
      // The slot after the charted groups is kept for the remaining ones.
      const slot = rank < chartGroups ? rank : rank + 1;
      return seriesOf("group-" + id, nameOf(id), slot, (g) => g === id);
    }),
    ...(rest.size
      ? [
          seriesOf(
            "other",
            t("other", { count: rest.size }),
            chartGroups,
            (g) => rest.has(g),
          ),
        ]
      : []),
  ];
  const estimates = new Map(
    rows
      .filter((row) => row.period === "current" && row.hasEstimate)
      .map(({ start, end }) => [start, { start, end, label: t("estimated") }]),
  );

  const columns: Column<CostGroup>[] = [
    { id: "group", label: groupLabel, width: 140, render: (g) => nameOf(g.id) },
    {
      id: "status",
      label: t("status"),
      width: 110,
      render: (g) => (
        <StatusIndicator
          size="small"
          status={g.current.hasEstimate ? "info" : "neutral"}
        >
          {g.current.hasEstimate ? t("estimated") : t("final")}
        </StatusIndicator>
      ),
    },
    ...(["charges", "credits"] as const).map((id) => ({
      id,
      label: t(id),
      width: 120,
      align: "end" as const,
      render: (g: CostGroup) => amount(g.current[id]),
    })),
    {
      id: "net",
      label: t("netCost"),
      width: 120,
      align: "end",
      render: (g) => <strong>{amount(g.current.net)}</strong>,
    },
    ...(comparison
      ? ([
          {
            id: "previous",
            label: t("comparisonCost"),
            width: 150,
            align: "end",
            render: (g) => amount(g.previous?.net ?? 0),
          },
          {
            id: "change",
            label: t("change"),
            width: 170,
            align: "end",
            render: changeText,
          },
        ] satisfies Column<CostGroup>[])
      : []),
  ];
  const sortValue = (g: CostGroup) => {
    switch (sort.id) {
      case "group":
        return nameOf(g.id);
      case "charges":
      case "credits":
        return g.current[sort.id];
      case "previous":
        return g.previous?.net ?? 0;
      case "change":
        return difference(g);
      case "status":
        return Number(g.current.hasEstimate);
      default:
        return g.current.net;
    }
  };
  const sorted = [...groups].sort((a, b) => {
    const [x, y] = [sortValue(a), sortValue(b)];
    const order =
      typeof x === "string"
        ? x.localeCompare(String(y), locale)
        : x - Number(y);
    return sort.ascending ? order : -order;
  });

  const incomplete =
    completeThrough !== undefined && completeThrough < range.end;
  const hasFilter = Object.values(view.filters).some(Boolean);
  const hasError = error != null && error !== "";
  async function runExport() {
    setExporting("busy");
    try {
      await onExport!({ view, range, currency, rows });
      setExporting("done");
    } catch {
      setExporting("failed");
    }
  }
  return (
    <div
      {...rootAttributes(host, "cost-explorer", "nf-stack")}
      aria-busy={isLoading || host["aria-busy"]}
    >
      <Panel
        title={title ?? t("title")}
        description={
          <>
            {date(range.start)} – {date(range.end - 1)} · {range.zone}
          </>
        }
        actions={
          onExport && (
            <Button
              isLoading={exporting === "busy"}
              disabled={isLoading || !rows.length}
              onClick={runExport}
            >
              {t("export")}
            </Button>
          )
        }
      >
        <div className="nf-row nf-form-row nf-cost-filters">
          {periods && onPeriodChange && (
            <Field label={t("period")}>
              <Select
                value={period}
                onChange={(e) => {
                  setExporting("");
                  onPeriodChange(e.target.value);
                }}
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={t("groupBy")}>
            <Select
              value={view.groupBy}
              onChange={(e) => change({ groupBy: e.target.value })}
            >
              {dimensions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </Select>
          </Field>
          {dimensions.map((d) => {
            const current = view.filters[d.id] ?? "";
            const options = new Set(entries.map((e) => costValue(e, d.id)));
            // A filter stays visible when the new period has no such costs.
            options.add(current);
            options.delete("");
            return (
              <Field key={d.id} label={d.label}>
                <Select
                  value={current}
                  onChange={(e) =>
                    change({
                      filters: { ...view.filters, [d.id]: e.target.value },
                    })
                  }
                >
                  <option value="">{t("all")}</option>
                  {[...options].sort().map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </Select>
              </Field>
            );
          })}
        </div>
        {range.comparison && (
          <Checkbox
            checked={view.compare}
            onChange={(e) => change({ compare: e.target.checked })}
            label={t("compare", {
              period:
                date(range.comparison.start) +
                " – " +
                date(range.comparison.end - 1),
            })}
          />
        )}
        {hasError && (
          <Notice
            tone="danger"
            role="alert"
            actions={
              onRetry && (
                <Button size="small" disabled={isLoading} onClick={onRetry}>
                  {t("retry")}
                </Button>
              )
            }
          >
            {error}
          </Notice>
        )}
        {incomplete && (
          <Notice tone="info">
            {t(comparison ? "partialComparison" : "partial", {
              date: date(completeThrough - 1),
            })}
          </Notice>
        )}
        <div className="nf-cost-totals">
          <Metric
            label={t("netCost")}
            value={amount(total.current.net)}
            detail={
              total.current.hasEstimate
                ? t("estimatedPart", {
                    amount: amount(total.current.estimated),
                  })
                : undefined
            }
            isLoading={isLoading}
          />
          <Metric
            label={t("credits")}
            value={amount(total.current.credits)}
            isLoading={isLoading}
          />
          {comparison && (
            <>
              <Metric
                label={t("comparisonCost")}
                value={amount(total.previous?.net ?? 0)}
                isLoading={isLoading}
              />
              <Metric
                label={t("change")}
                value={changeText(total)}
                isLoading={isLoading}
              />
            </>
          )}
        </div>
        <LiveMessage className="nf-supporting">
          {isLoading
            ? t("loading")
            : exporting === "done"
              ? t("exported")
              : t("summary", {
                  total: amount(total.current.net),
                  count: groups.length,
                })}
        </LiveMessage>
        {exporting === "failed" && (
          <Notice tone="danger" role="alert">
            {t("exportFailed")}
          </Notice>
        )}
      </Panel>
      {groups.length ? (
        <>
          <ChartPanel
            title={t("chart", { dimension: groupLabel })}
            range={{ ...range, comparison }}
            series={series}
            mode={mode}
            stacked
            granularity={granularity}
            aggregation="sum"
            completeThrough={completeThrough}
            spans={[...estimates.values()]}
            height={200}
            messages={{ noSample: t("noCost") }}
          />
          <DataTable
            label={t("table", { dimension: groupLabel })}
            rows={sorted}
            rowKey="id"
            columns={columns}
            columnFeatures={[]}
            sort={sort.id}
            ascending={sort.ascending}
            onSortChange={(id, ascending) => setSort({ id, ascending })}
          />
        </>
      ) : (
        !isLoading &&
        !hasError && (
          <div className="nf-box">
            <EmptyState
              title={t("empty")}
              description={t("emptyHint")}
              actions={
                hasFilter && (
                  <Button onClick={() => change({ filters: {} })}>
                    {t("clear")}
                  </Button>
                )
              }
            />
          </div>
        )
      )}
    </div>
  );
}
