"use client";
import { useCallback, useEffect, useRef } from "react";
import {
  DataTable,
  EmptyState,
  PageHeader,
  Panel,
  Skeleton,
  type FieldColumn,
} from "@noxfabric/ui";
import type { DeploymentAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import { serviceStates, type ServiceSummary } from "./types";
import styles from "./Deployments.module.css";

const columns: FieldColumn<ServiceSummary & { href: string }>[] = [
  { field: "label", label: "Service", width: 190, hrefField: "href" },
  {
    field: "state",
    label: "State",
    width: 130,
    format: { type: "status", values: serviceStates },
  },
  {
    field: "revision",
    label: "Revision",
    width: 110,
    format: { type: "code" },
  },
  {
    field: "deployedAt",
    label: "Deployed",
    width: 190,
    format: { type: "dateTime" },
  },
  { field: "deployedBy", label: "Deployed by", width: 150 },
];

export function ServiceList({ adapter }: { adapter: DeploymentAdapter }) {
  const search = useSearch();
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback((signal) => adapter.listServices({ signal }), [adapter]),
  );
  const { data, error, isLoading, reload } = loaded;
  // Follow the deployments that are running.
  useEffect(() => {
    if (!data?.some(({ state }) => state === "deploying")) return;
    const timer = setTimeout(reload, 5000);
    return () => clearTimeout(timer);
  }, [data, reload]);
  return (
    <>
      <PageHeader
        title="Deployments"
        description="Open a service to follow its deployment, or to roll it back."
      />
      <Panel
        ref={panel}
        tabIndex={-1}
        aria-label="Services"
        title="Services"
        description="The latest deployment of each service. Times are in UTC."
      >
        {error !== undefined ? (
          <LoadError
            title="Could not load services"
            loaded={loaded}
            focusRef={panel}
          />
        ) : (
          <DataTable
            label="Services"
            mode="unpaged"
            columns={columns}
            rows={(data ?? []).map((service) => ({
              ...service,
              href: hrefWith(search, { service: service.id }),
            }))}
            rowKey="id"
            linkComponent={AppLink}
            loading={!data}
            aria-busy={isLoading}
            loadingContent={
              <Skeleton label="Loading services" className={styles.line} />
            }
            empty={
              <EmptyState
                title="No deployments yet"
                description="Services appear here after their first deployment."
              />
            }
          />
        )}
      </Panel>
    </>
  );
}
