"use client";
import { useMemo, useRef, useState } from "react";
import {
  Button,
  ChartPanel,
  Checkbox,
  DashboardBuilder,
  DataTable,
  Field,
  Metric,
  Select,
  StatusIndicator,
  UsageMeter,
  type DashboardLayout,
  type DashboardWidget,
} from "@noxfabric/ui";
import { readDashboardLayout } from "@noxfabric/ui/models";
import {
  deployments,
  periods,
  regions,
  requestTotals,
  seriesFor,
  storageUsed,
  type DashboardFilters,
} from "./dashboard-data";
import { Demo } from "./Demo";

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function Latency({ filters }: { filters: DashboardFilters }) {
  const { range, granularity } = periods[filters.period];
  return (
    <ChartPanel
      title="95th percentile"
      mode="line"
      range={range}
      granularity={granularity}
      series={seriesFor("latency", filters)}
    />
  );
}

/** The host owns the data, the filters and where the layout is stored. */
export function DashboardDemo() {
  const [filters, setFilters] = useState<DashboardFilters>({
      region: "all",
      period: "day",
    }),
    [stored, setStored] = useState<string>(),
    [opened, setOpened] = useState(0),
    [dirty, setDirty] = useState(false),
    [failWidget, setFailWidget] = useState(false),
    [failSave, setFailSave] = useState(false);
  const failing = useRef(failSave);
  failing.current = failSave;
  const layout = useMemo<DashboardLayout | null>(
    () => (stored ? JSON.parse(stored) : null),
    [stored],
  );
  const widgets = useMemo<DashboardWidget<DashboardFilters>[]>(
    () => [
      {
        id: "requests",
        title: "Requests",
        sizes: { wide: { width: 3, height: 1 }, medium: { width: 3, height: 1 } },
        render: (f) => (
          <Metric
            label={periods[f.period].label}
            value={compact.format(requestTotals(f).requests)}
          />
        ),
      },
      {
        id: "errors",
        title: "Failed requests",
        sizes: { wide: { width: 3, height: 1 }, medium: { width: 3, height: 1 } },
        render: (f) => (
          <Metric
            label={periods[f.period].label}
            value={requestTotals(f).failedPercent + "%"}
          />
        ),
      },
      {
        id: "storage",
        title: "Storage",
        sizes: { wide: { width: 6, height: 1 }, medium: { width: 6, height: 1 } },
        render: (f) => (
          <UsageMeter
            label="Object storage"
            used={storageUsed(f)}
            limit={500}
            format={{ type: "number", unit: "gigabyte" }}
          />
        ),
      },
      {
        id: "traffic",
        title: "Traffic",
        description: "Requests by region",
        sizes: { wide: { width: 6, height: 3 }, medium: { width: 6, height: 3 } },
        render: (f) => (
          <ChartPanel
            title="All services"
            stacked
            aggregation="sum"
            range={periods[f.period].range}
            granularity={periods[f.period].granularity}
            series={seriesFor("requests", f)}
          />
        ),
      },
      {
        id: "latency",
        title: "Latency",
        description: "API gateway",
        sizes: { wide: { width: 6, height: 3 }, medium: { width: 6, height: 3 } },
        render: (f) => {
          if (failWidget) throw Error("Simulated widget failure");
          return <Latency filters={f} />;
        },
      },
      {
        id: "deployments",
        title: "Recent deployments",
        sizes: { wide: { width: 12, height: 2 }, medium: { width: 6, height: 2 } },
        render: (f) => (
          <DataTable
            rows={deployments(f)}
            rowKey="id"
            label="Recent deployments"
            mode="unpaged"
            columns={[
              { field: "service", label: "Service" },
              { field: "region", label: "Region" },
              {
                id: "state",
                label: "State",
                render: (row) => (
                  <StatusIndicator status={row.tone} size="small">
                    {row.state}
                  </StatusIndicator>
                ),
              },
            ]}
          />
        ),
      },
      {
        id: "on-call",
        title: "On call",
        hiddenByDefault: true,
        sizes: { wide: { width: 3, height: 1 } },
        render: () => <Metric label="Until 18:00 UTC" value="Maya Chen" />,
      },
    ],
    [failWidget],
  );
  return (
    <Demo
      controls={
        <>
          <Checkbox
            label="Simulate widget failure"
            checked={failWidget}
            onChange={(e) => setFailWidget(e.target.checked)}
          />
          <Checkbox
            label="Simulate save failure"
            checked={failSave}
            onChange={(e) => setFailSave(e.target.checked)}
          />
          <Button size="small" onClick={() => setOpened(opened + 1)}>
            Reopen dashboard
          </Button>
          <Button
            size="small"
            onClick={() => {
              const other = readDashboardLayout(layout, widgets);
              other.revision += 1;
              other.arrangements.wide.reverse();
              setStored(JSON.stringify(other));
            }}
          >
            Save in another tab
          </Button>
          <span className="nf-supporting">
            {dirty
              ? "Unsaved layout"
              : `Saved revision: ${layout?.revision ?? "none"}`}
          </span>
        </>
      }
    >
      <DashboardBuilder
        key={opened}
        title="Production overview"
        description="Checkout platform"
        widgets={widgets}
        layout={layout}
        filters={filters}
        onDirtyChange={setDirty}
        onSave={async (next) => {
          await new Promise((resolve) => setTimeout(resolve, 400));
          if (failing.current) throw Error("Request failed");
          setStored(JSON.stringify(next));
        }}
        filterControls={
          <div className="nf-row nf-form-row">
            <Field label="Region">
              <Select
                value={filters.region}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    region: e.target.value as DashboardFilters["region"],
                  })
                }
              >
                <option value="all">All regions</option>
                {Object.entries(regions).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Period">
              <Select
                value={filters.period}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    period: e.target.value as DashboardFilters["period"],
                  })
                }
              >
                {Object.entries(periods).map(([id, { label }]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        }
      />
    </Demo>
  );
}
