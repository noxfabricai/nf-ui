"use client";
import { useCallback, useRef } from "react";
import {
  DataTable,
  EmptyState,
  Field,
  LinkButton,
  PageHeader,
  Panel,
  Select,
  Skeleton,
  type FieldColumn,
} from "@noxfabric/ui";
import type { DashboardAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import { activityKinds, type Activity, type ActivityKind, type Scope } from "./types";
import styles from "./Dashboard.module.css";

const columns: FieldColumn<Activity>[] = [
  { field: "time", label: "Time", width: 190, format: { type: "dateTime" } },
  { field: "action", label: "Action", width: 190 },
  { field: "resource", label: "Resource", width: 140, format: { type: "code" } },
  { field: "actor", label: "Actor", width: 140 },
  {
    field: "outcome",
    label: "Outcome",
    width: 130,
    format: {
      type: "status",
      values: {
        succeeded: { label: "Succeeded", status: "success" },
        running: { label: "Running", status: "info" },
        failed: { label: "Failed", status: "danger" },
      },
    },
  },
];

type ActivityProps = { adapter: DashboardAdapter; scope: Scope };

export function ActivityTable({
  adapter,
  scope,
  kind,
  page,
  pageSize,
  hasPager = false,
}: ActivityProps & {
  kind?: ActivityKind;
  page: number;
  pageSize: number;
  hasPager?: boolean;
}) {
  const search = useSearch();
  const root = useRef<HTMLDivElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) =>
        adapter.listActivity({ scope, kind, page, pageSize }, { signal }),
      [adapter, scope, kind, page, pageSize],
    ),
  );
  const { data, error, isLoading } = loaded;
  return (
    <div ref={root} tabIndex={-1} role="group" aria-label="Activity">
      {error !== undefined ? (
        <LoadError
          title="Could not load activity"
          loaded={loaded}
          focusRef={root}
        />
      ) : (
        <DataTable
          label="Activity"
          columns={columns}
          rows={data?.rows ?? []}
          rowKey="id"
          // Rows stay in view while the next page loads.
          loading={!data}
          aria-busy={isLoading}
          loadingContent={
            <Skeleton label="Loading activity" className={styles.line} />
          }
          {...(hasPager
            ? {
                mode: "server",
                page: data?.page ?? page,
                pageSize,
                total: data?.total ?? 0,
                pageHref: { href: hrefWith(search, { page: "" }) },
                linkComponent: AppLink,
              }
            : { mode: "unpaged" })}
          empty={
            kind ? (
              <EmptyState
                title="No activity matches this filter"
                description="Choose another type, or clear the filter."
                actions={
                  <LinkButton
                    linkComponent={AppLink}
                    href={hrefWith(search, { kind: "", page: "" })}
                  >
                    Clear filter
                  </LinkButton>
                }
              />
            ) : (
              <EmptyState
                title="No activity yet"
                description="Deployments, configuration and access changes appear here."
              />
            )
          }
        />
      )}
    </div>
  );
}

const kinds = Object.keys(activityKinds) as ActivityKind[];

export function ActivityView(props: ActivityProps) {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const kind = kinds.find((value) => value === params.get("kind"));
  const page = Number(params.get("page"));
  return (
    <>
      <PageHeader
        title="Activity"
        description="Who changed what in this scope, newest first."
      />
      <Panel title="All activity" description="Times are in UTC.">
        <div className={styles.content}>
          <Field label="Type" className={styles.filter}>
            <Select
              value={kind ?? ""}
              onChange={(event) =>
                navigate(
                  hrefWith(search, { kind: event.target.value, page: "" }),
                )
              }
            >
              <option value="">All types</option>
              {kinds.map((value) => (
                <option key={value} value={value}>
                  {activityKinds[value]}
                </option>
              ))}
            </Select>
          </Field>
          <ActivityTable
            {...props}
            kind={kind}
            page={Number.isSafeInteger(page) && page > 0 ? page : 1}
            pageSize={10}
            hasPager
          />
        </div>
      </Panel>
    </>
  );
}
