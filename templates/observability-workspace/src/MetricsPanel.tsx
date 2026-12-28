"use client";
import { useCallback, useRef } from "react";
import {
  ChartPanel,
  EmptyState,
  Metric,
  Panel,
  Skeleton,
} from "@noxfabric/ui";
import {
  aggregateSamples,
  type Aggregation,
  type MetricSeries,
} from "@noxfabric/ui/models";
import type { ObservabilityAdapter } from "./adapter";
import { formatInZone, hour } from "./query";
import { formatNumber } from "./shell/format";
import { LoadError, useLoad } from "./shell/load";
import type { Metrics, Sample, TimeRange, TimeWindow } from "./types";
import styles from "./Workspace.module.css";

export function MetricsPanel({
  adapter,
  service,
  range,
  version,
}: {
  adapter: ObservabilityAdapter;
  service?: string;
  range: TimeRange;
  /** Reads the metrics again when it changes. */
  version: number;
}) {
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      async (signal) => {
        const metrics = await adapter.getMetrics({ service, range }, { signal });
        // The charts keep the range of their samples while the next ones load.
        return metrics && { metrics, range };
      },
      [adapter, service, range, version],
    ),
  );
  const { data, error, isLoading } = loaded;
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Metrics"
      aria-busy={isLoading}
      title="Metrics"
      description={`${formatInZone(range.start, range.zone)} to ${formatInZone(range.end, range.zone)}`}
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load metrics"
          loaded={loaded}
          focusRef={panel}
        />
      ) : data ? (
        <Charts {...data} />
      ) : isLoading ? (
        <Skeleton label="Loading metrics" className={styles.block} />
      ) : (
        <EmptyState
          title="No metrics yet"
          description="Metrics appear here after the first request."
        />
      )}
    </Panel>
  );
}

const percent = (value: number) =>
  formatNumber(value, { style: "percent", maximumFractionDigits: 2 });

function Charts({ metrics, range }: { metrics: Metrics; range: TimeRange }) {
  const { succeeded, failed, median, p95 } = metrics;
  const read = (samples: Sample[], window: TimeWindow, method: Aggregation) =>
    aggregateSamples(samples, window, 1, method)[0] ?? 0;
  const totals = (window: TimeWindow) => {
    const failures = read(failed, window, "sum");
    const requests = read(succeeded, window, "sum") + failures;
    return {
      requests,
      errorRate: requests ? failures / requests : 0,
      latency: read(p95, window, "average"),
    };
  };
  const current = totals(range);
  const before = range.comparison && totals(range.comparison);
  const count = (value: number) =>
    formatNumber(value, { notation: "compact", maximumFractionDigits: 1 });
  const duration = (value: number) =>
    formatNumber(value, {
      style: "unit",
      unit: "millisecond",
      maximumFractionDigits: 0,
    });
  const from = (value?: string) => value && "From " + value;

  const chart = {
    range,
    buckets: 30,
    timeFormat: range.end - range.start > 12 * hour ? "dateTime" : "time",
  } as const;
  const requests: MetricSeries[] = [
    {
      id: "succeeded",
      label: "Succeeded",
      unit: "requests",
      tone: "success",
      points: succeeded,
    },
    {
      id: "failed",
      label: "Failed",
      unit: "requests",
      tone: "danger",
      points: failed,
    },
  ];
  const format = { type: "number", maximumFractionDigits: 0 } as const;
  const latency: MetricSeries[] = [
    { id: "median", label: "Median", unit: "ms", format, points: median },
    { id: "p95", label: "95th percentile", unit: "ms", format, points: p95 },
  ];
  return (
    <div className={styles.stack}>
      <div className={styles.metrics}>
        <Metric
          label="Requests"
          value={count(current.requests)}
          detail={from(before && count(before.requests))}
        />
        <Metric
          label="Error rate"
          value={percent(current.errorRate)}
          detail={from(before && percent(before.errorRate))}
        />
        <Metric
          label="Latency, 95th percentile"
          value={duration(current.latency)}
          detail={from(before && duration(before.latency))}
        />
      </div>
      <div className={styles.charts}>
        <ChartPanel
          {...chart}
          title="Requests"
          series={requests}
          aggregation="sum"
          stacked
        />
        <ChartPanel {...chart} title="Latency" series={latency} mode="line" />
      </div>
    </div>
  );
}
