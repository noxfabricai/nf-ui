"use client";
import { useCallback, useRef } from "react";
import {
  DataTable,
  EmptyState,
  Panel,
  Skeleton,
  type FieldColumn,
} from "@noxfabric/ui";
import type { IdentityAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import type { RoleSummary } from "./types";
import styles from "./Identity.module.css";

const columns: FieldColumn<RoleSummary & { href: string }>[] = [
  { field: "name", label: "Role", width: 160, hrefField: "href" },
  { field: "description", label: "Description", width: 340 },
  { field: "members", label: "Members", width: 100, format: { type: "number" } },
  {
    field: "updatedAt",
    label: "Last change",
    width: 190,
    format: { type: "dateTime" },
  },
];

export function RoleList({ adapter }: { adapter: IdentityAdapter }) {
  const search = useSearch();
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback((signal) => adapter.listRoles({ signal }), [adapter]),
  );
  const { data, error, isLoading } = loaded;
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Roles"
      title="Roles"
      description="Open a role to see its members and change its permissions. Times are in UTC."
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load roles"
          loaded={loaded}
          focusRef={panel}
        />
      ) : (
        <DataTable
          label="Roles"
          mode="unpaged"
          columns={columns}
          rows={(data ?? []).map((role) => ({
            ...role,
            href: hrefWith(search, { role: role.id }),
          }))}
          rowKey="id"
          linkComponent={AppLink}
          loading={!data}
          aria-busy={isLoading}
          loadingContent={
            <Skeleton label="Loading roles" className={styles.line} />
          }
          empty={
            <EmptyState
              title="No roles yet"
              description="Roles appear here after your organization creates the first one."
            />
          }
        />
      )}
    </Panel>
  );
}
