"use client";
import { useCallback, useRef } from "react";
import {
  DataTable,
  EmptyState,
  LinkButton,
  PageHeader,
  Panel,
  Skeleton,
  type FieldColumn,
} from "@noxfabric/ui";
import type { ProvisioningAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import { resourceStates, type ResourceSummary } from "./types";
import styles from "./Provisioning.module.css";

const columns: FieldColumn<ResourceSummary & { href: string }>[] = [
  { field: "name", label: "Name", width: 160, hrefField: "href" },
  { field: "kind", label: "Type", width: 180 },
  { field: "region", label: "Region", width: 140, format: { type: "code" } },
  {
    field: "state",
    label: "State",
    width: 120,
    format: { type: "status", values: resourceStates },
  },
  {
    field: "monthlyCost",
    label: "Monthly cost",
    width: 130,
    format: { type: "currency", currency: "USD" },
  },
  {
    field: "createdAt",
    label: "Created",
    width: 190,
    format: { type: "dateTime" },
  },
];

export function ResourceList({ adapter }: { adapter: ProvisioningAdapter }) {
  const search = useSearch();
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback((signal) => adapter.listResources({ signal }), [adapter]),
  );
  const { data, error, isLoading } = loaded;
  return (
    <>
      <PageHeader
        title="Resources"
        description="The services and databases of this project."
        actions={
          <LinkButton
            tone="primary"
            linkComponent={AppLink}
            href={hrefWith(search, { view: "new" })}
          >
            Create resource
          </LinkButton>
        }
      />
      <Panel
        ref={panel}
        tabIndex={-1}
        aria-label="All resources"
        title="All resources"
        description="Newest first. Times are in UTC."
      >
        {error !== undefined ? (
          <LoadError
            title="Could not load resources"
            loaded={loaded}
            focusRef={panel}
          />
        ) : (
          <DataTable
            label="Resources"
            mode="unpaged"
            columns={columns}
            rows={(data ?? []).map((resource) => ({
              ...resource,
              href: hrefWith(search, { resource: resource.id }),
            }))}
            rowKey="id"
            linkComponent={AppLink}
            loading={!data}
            aria-busy={isLoading}
            loadingContent={
              <Skeleton label="Loading resources" className={styles.line} />
            }
            empty={
              <EmptyState
                title="No resources yet"
                description="Create a service or a database, and it appears here."
              />
            }
          />
        )}
      </Panel>
    </>
  );
}
