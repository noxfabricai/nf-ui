"use client";
import { useCallback, useRef } from "react";
import {
  DataTable,
  EmptyState,
  Panel,
  Skeleton,
  type FieldColumn,
} from "@noxfabric/ui";
import type { ObservabilityAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import type { RequestSummary, TimeRange } from "./types";
import styles from "./Workspace.module.css";

const limit = 8;

const columns: FieldColumn<RequestSummary & { href: string }>[] = [
  {
    field: "correlationId",
    label: "Correlation ID",
    width: 150,
    hrefField: "href",
  },
  { field: "time", label: "Time", width: 190, format: { type: "dateTime" } },
  { field: "route", label: "Route", width: 170, format: { type: "code" } },
  {
    field: "outcome",
    label: "Outcome",
    width: 130,
    format: {
      type: "status",
      values: {
        succeeded: { label: "Succeeded", status: "success" },
        failed: { label: "Failed", status: "danger" },
      },
    },
  },
  {
    field: "duration",
    label: "Duration",
    width: 110,
    format: { type: "number", unit: "millisecond" },
  },
];

/** The latest requests. Each one links to its trace and its logs. */
export function RequestsPanel({
  adapter,
  service,
  range,
  version,
  correlationId,
}: {
  adapter: ObservabilityAdapter;
  service?: string;
  range: TimeRange;
  /** Reads the requests again when it changes. */
  version: number;
  correlationId: string;
}) {
  const search = useSearch();
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.listRequests({ service, range, limit }, { signal }),
      [adapter, service, range, version],
    ),
  );
  const { data, error, isLoading } = loaded;
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Requests"
      title="Requests"
      description={`The latest ${limit} in this range. Open one to see its trace and its logs.`}
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load requests"
          loaded={loaded}
          focusRef={panel}
        />
      ) : (
        <DataTable
          label="Requests"
          mode="unpaged"
          columns={columns}
          rows={(data ?? []).map((request) => ({
            ...request,
            href: hrefWith(search, { correlation: request.correlationId }),
          }))}
          rowKey="correlationId"
          activeKey={correlationId}
          linkComponent={AppLink}
          // Rows stay in view while the next ones load.
          loading={!data}
          aria-busy={isLoading}
          loadingContent={
            <Skeleton label="Loading requests" className={styles.line} />
          }
          empty={
            <EmptyState
              title="No requests yet"
              description="Requests in this time range appear here."
            />
          }
        />
      )}
    </Panel>
  );
}
