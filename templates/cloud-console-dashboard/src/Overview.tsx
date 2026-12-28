"use client";
import { useCallback, useRef } from "react";
import {
  ChartPanel,
  EmptyState,
  LinkButton,
  Metric,
  PageHeader,
  Panel,
  Select,
  Skeleton,
} from "@noxfabric/ui";
import { ActivityTable } from "./Activity";
import type { DashboardAdapter } from "./adapter";
import { QuotaList } from "./Quotas";
import { formatDateTime, formatNumber, timeZone } from "./shell/format";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import { periods, type Change, type Metrics, type Period, type Scope } from "./types";
import styles from "./Dashboard.module.css";

type PageProps = { adapter: DashboardAdapter; scope: Scope };

const readPeriod = (search: string): Period => {
  const value = new URLSearchParams(search).get("period");
  return (Object.keys(periods) as Period[]).find((id) => id === value) ?? "24h";
};

export function Overview({ adapter, scope }: PageProps) {
  const search = useSearch();
  const link = (view: string, label: string) => (
    <LinkButton
      size="small"
      linkComponent={AppLink}
      href={hrefWith(search, { view })}
    >
      {label}
    </LinkButton>
  );
  return (
    <>
      <PageHeader
        title="Overview"
        description={`${scope.project} · ${scope.environment} · ${scope.region}`}
      />
      <Usage adapter={adapter} scope={scope} />
      <Panel
        title="Quotas"
        description="The three that are closest to their limit."
        actions={link("quotas", "View all quotas")}
      >
        <QuotaList adapter={adapter} scope={scope} limit={3} />
      </Panel>
      <Panel
        title="Recent activity"
        description="The latest changes in this scope. Times are in UTC."
        actions={link("activity", "View all activity")}
      >
        <ActivityTable adapter={adapter} scope={scope} page={1} pageSize={5} />
      </Panel>
    </>
  );
}

function Usage({ adapter, scope }: PageProps) {
  const search = useSearch();
  const period = readPeriod(search);
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getMetrics({ scope, period }, { signal }),
      [adapter, scope, period],
    ),
  );
  const { data, error, isLoading } = loaded;
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Usage"
      aria-busy={isLoading}
      title="Usage"
      description={
        data
          ? `${formatDateTime(data.range.start)} to ${formatDateTime(data.range.end)}, compared with the ${periods[period].before}.`
          : periods[period].label
      }
      actions={
        <Select
          aria-label="Period"
          value={period}
          onChange={(event) =>
            navigate(hrefWith(search, { period: event.target.value }))
          }
        >
          {Object.entries(periods).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
      }
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load usage"
          loaded={loaded}
          focusRef={panel}
        />
      ) : data ? (
        <Charts metrics={data} />
      ) : isLoading ? (
        <Skeleton label="Loading usage" className={styles.block} />
      ) : (
        <EmptyState
          title="No traffic yet"
          description="Metrics appear here after the first request to this scope."
        />
      )}
    </Panel>
  );
}

const compact = (value: number) =>
  formatNumber(value, { notation: "compact", maximumFractionDigits: 1 });
const percent = (value: number) =>
  formatNumber(value, { style: "percent", maximumFractionDigits: 2 });

function Charts({ metrics }: { metrics: Metrics }) {
  const { requests, errorRate, latency, egress, range, granularity } = metrics;
  const change = ({ value, before }: Change) => {
    if (before === 0) return undefined;
    const share = formatNumber(Math.abs(value / before - 1), {
      style: "percent",
      maximumFractionDigits: 1,
    });
    return value < before ? "Down " + share : "Up " + share;
  };
  const chart = {
    range: { ...range, zone: timeZone },
    granularity,
    timeFormat: granularity === "hour" ? "time" : "date",
  } as const;
  return (
    <>
      <div className={styles.metrics}>
        <Metric
          label="Requests"
          value={compact(requests.value)}
          detail={change(requests)}
        />
        <Metric
          label="Error rate"
          value={percent(errorRate.value)}
          detail={"From " + percent(errorRate.before)}
        />
        <Metric
          label="Latency, 95th percentile"
          value={formatNumber(latency.value, {
            style: "unit",
            unit: "millisecond",
            maximumFractionDigits: 0,
          })}
          detail={change(latency)}
        />
        <Metric
          label="Data transfer"
          value={compact(egress.value) + " GB"}
          detail={change(egress)}
        />
      </div>
      <div className={styles.charts}>
        <ChartPanel
          {...chart}
          title="Traffic"
          series={metrics.requestSeries}
          aggregation="sum"
          stacked
        />
        <ChartPanel
          {...chart}
          title="Latency"
          series={metrics.latencySeries}
          mode="line"
        />
      </div>
    </>
  );
}
