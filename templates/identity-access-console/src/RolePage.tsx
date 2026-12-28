"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Breadcrumbs,
  DataTable,
  EmptyState,
  LinkButton,
  Notice,
  PageHeader,
  Panel,
  PermissionsMatrix,
  RoleEditor,
  Skeleton,
  Toast,
  type FieldColumn,
} from "@noxfabric/ui";
import type { IdentityAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink } from "./shell/url";
import type { Member, PermissionEdit } from "./types";
import styles from "./Identity.module.css";

const columns: FieldColumn<Member>[] = [
  { field: "name", label: "Member", width: 240 },
  { field: "assignedBy", label: "Assigned through", width: 200 },
];

/** The permissions and the members of one role. */
export function RolePage({
  id,
  list,
  adapter,
}: {
  id: string;
  /** The URL of the role list. */
  list: string;
  adapter: IdentityAdapter;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState("");
  const [message, setMessage] = useState("");
  const loaded = useLoad(
    useCallback((signal) => adapter.getRole(id, { signal }), [adapter, id]),
  );
  const { data, error, reload } = loaded;
  const revision = data?.revision;
  const saved = useRef(false);
  // The editor starts again with the new revision, and its buttons go away.
  useEffect(() => {
    if (!saved.current) return;
    saved.current = false;
    if (document.activeElement === document.body) root.current?.focus();
  }, [revision]);

  async function save(edits: PermissionEdit[], revision: string) {
    setFailure("");
    try {
      await adapter.saveRole({ id, revision, edits });
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : "Try again.");
      throw cause;
    }
    saved.current = true;
    setMessage(`The permissions of ${data?.role.name} are saved.`);
    reload();
  }

  return (
    <>
      <PageHeader
        title={data?.role.name ?? "Role"}
        description={data?.role.description ?? <code>{id}</code>}
        breadcrumbs={
          <Breadcrumbs
            linkComponent={AppLink}
            items={[
              { id: "roles", label: "Roles", href: list },
              { id: "role", label: data?.role.name ?? id },
            ]}
          />
        }
      />
      <div
        ref={root}
        tabIndex={-1}
        role="group"
        aria-label="Permissions"
        className={styles.stack}
      >
        {error !== undefined && (
          <LoadError
            title="Could not load this role"
            loaded={loaded}
            focusRef={root}
          />
        )}
        {failure && (
          <Notice tone="danger" title="The permissions were not saved">
            {failure}
          </Notice>
        )}
        {data === undefined ? (
          error === undefined && (
            <Skeleton label="Loading the role" className={styles.block} />
          )
        ) : data === null ? (
          <EmptyState
            title="Role not found"
            description="The ID is wrong, or the role was deleted."
            actions={
              <LinkButton linkComponent={AppLink} href={list}>
                View all roles
              </LinkButton>
            }
          />
        ) : data.role.isManaged ? (
          <>
            <Notice>This role is managed by Acme and cannot be changed.</Notice>
            <PermissionsMatrix
              resources={data.resources}
              actions={data.actions}
            />
          </>
        ) : (
          <RoleEditor
            roleName={data.role.name}
            revision={data.revision}
            resources={data.resources}
            actions={data.actions}
            onSave={save}
          />
        )}
      </div>
      {data && (
        <Panel
          title="Members"
          description="The people and service accounts that a change affects."
        >
          <DataTable
            label="Members"
            mode="unpaged"
            columns={columns}
            rows={data.members}
            rowKey="id"
            empty={
              <EmptyState
                title="No members"
                description="A change of this role affects nobody for now."
              />
            }
          />
        </Panel>
      )}
      <Toast
        tone="success"
        message={message}
        onDismiss={() => setMessage("")}
      />
    </>
  );
}
