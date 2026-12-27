"use client";

import { useState, type KeyboardEvent } from "react";
import { Button, StatusIndicator } from "./primitives.js";
import { Field, Select } from "./forms.js";
import { EmptyState, Notice } from "./layout.js";

export type PermissionState =
  "granted" | "inherited" | "denied" | "unavailable" | "unset";
export type EditablePermission = "granted" | "denied" | "unset";
export type PermissionCell = { state: PermissionState; source?: string };
export type PermissionResource = {
  id: string;
  label: string;
  permissions: Partial<Record<string, PermissionCell>>;
};
export type PermissionAction = { id: string; label: string };
export type PermissionEdit = {
  resourceId: string;
  actionId: string;
  state: EditablePermission;
};

const stateLabels: Record<PermissionState, string> = {
  granted: "Explicit grant",
  inherited: "Inherited grant",
  denied: "Explicit deny",
  unavailable: "Unavailable",
  unset: "No explicit permission",
};

const tone = {
  granted: "success",
  inherited: "info",
  denied: "danger",
  unavailable: "neutral",
  unset: "neutral",
} as const;

function editable(cell?: PermissionCell): boolean {
  return cell?.state !== "inherited" && cell?.state !== "unavailable";
}

function editKey(resourceId: string, actionId: string): string {
  return JSON.stringify([resourceId, actionId]);
}

export type PermissionsMatrixProps = {
  resources: PermissionResource[];
  actions: PermissionAction[];
  onEdit?: (edit: PermissionEdit) => void;
  disabled?: boolean;
};

export function PermissionsMatrix({
  resources,
  actions,
  onEdit,
  disabled,
}: PermissionsMatrixProps) {
  function navigate(event: KeyboardEvent<HTMLSelectElement>) {
    const movement: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const delta = movement[event.key];
    if (!event.altKey || !delta) return;
    event.preventDefault();
    const table = event.currentTarget.closest("table");
    const { row, column } = event.currentTarget.dataset;
    let r = Number(row) + delta[0];
    let c = Number(column) + delta[1];
    while (r >= 0 && r < resources.length && c >= 0 && c < actions.length) {
      const target = table?.querySelector<HTMLSelectElement>(
        `select[data-row="${r}"][data-column="${c}"]:enabled`,
      );
      if (target) {
        target.focus();
        return;
      }
      r += delta[0];
      c += delta[1];
    }
  }

  if (!resources.length || !actions.length) {
    return <EmptyState role="status" title="No permissions to display." />;
  }

  return (
    <div className="nf-box nf-stack nf-life">
      {onEdit && (
        <small>
          Use Alt and the arrow keys to move between editable cells.
        </small>
      )}
      <div
        className="nf-overflow"
        tabIndex={0}
        role="region"
        aria-label="Permissions table scroll area"
      >
        <table aria-label="Permissions matrix">
          <thead>
            <tr>
              <th scope="col">Resource</th>
              {actions.map((action) => (
                <th key={action.id} scope="col">
                  {action.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {resources.map((resource, row) => (
              <tr key={resource.id}>
                <th scope="row">{resource.label}</th>
                {actions.map((action, column) => {
                  const cell = resource.permissions[action.id];
                  const state = cell?.state ?? "unset";
                  return (
                    <td key={action.id}>
                      {onEdit && editable(cell) ? (
                        <Select
                          aria-label={resource.label + " · " + action.label}
                          data-row={row}
                          data-column={column}
                          disabled={disabled}
                          value={state}
                          onKeyDown={navigate}
                          onChange={(event) =>
                            onEdit({
                              resourceId: resource.id,
                              actionId: action.id,
                              state: event.target.value as EditablePermission,
                            })
                          }
                        >
                          {(["unset", "granted", "denied"] as const).map(
                            (option) => (
                              <option key={option} value={option}>
                                {stateLabels[option]}
                              </option>
                            ),
                          )}
                        </Select>
                      ) : (
                        <StatusIndicator status={tone[state]}>
                          {stateLabels[state]}
                        </StatusIndicator>
                      )}
                      {cell?.source && (
                        <div className="nf-muted">{cell.source}</div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export type RoleEditorProps = {
  roleName: string;
  revision: string;
  resources: PermissionResource[];
  actions: PermissionAction[];
  onSave: (changes: PermissionEdit[], revision: string) => Promise<void>;
};

export function RoleEditor(props: RoleEditorProps) {
  return (
    <RoleDraft
      key={JSON.stringify([props.roleName, props.revision])}
      {...props}
    />
  );
}

function RoleDraft({
  roleName,
  revision,
  resources,
  actions,
  onSave,
}: RoleEditorProps) {
  const [draft, setDraft] = useState<Record<string, EditablePermission>>({});
  const [bulkAction, setBulkAction] = useState("");
  const [bulkState, setBulkState] = useState<EditablePermission>("unset");
  const [review, setReview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState(false);

  const changes = resources.flatMap((resource) =>
    actions.flatMap((action) => {
      const cell = resource.permissions[action.id];
      const state = draft[editKey(resource.id, action.id)];
      return state && editable(cell) && state !== (cell?.state ?? "unset")
        ? [
            {
              resourceId: resource.id,
              resourceLabel: resource.label,
              actionId: action.id,
              actionLabel: action.label,
              previous: cell?.state ?? "unset",
              state,
            },
          ]
        : [];
    }),
  );
  const signature = JSON.stringify(changes);
  const reviewed = review === signature;
  const displayed = resources.map((resource) => ({
    ...resource,
    permissions: {
      ...resource.permissions,
      ...Object.fromEntries(
        changes
          .filter((change) => change.resourceId === resource.id)
          .map((change) => [change.actionId, { state: change.state }]),
      ),
    },
  }));

  function update(edits: PermissionEdit[]) {
    setDraft((previous) => {
      const next = { ...previous };
      for (const edit of edits)
        next[editKey(edit.resourceId, edit.actionId)] = edit.state;
      return next;
    });
    setReview(null);
    setStatus("");
    setError(false);
  }

  async function save() {
    if (!reviewed || !changes.length || busy) return;
    setBusy(true);
    setStatus("");
    setError(false);
    try {
      await onSave(
        changes.map(({ resourceId, actionId, state }) => ({
          resourceId,
          actionId,
          state,
        })),
        revision,
      );
      setDraft({});
      setReview(null);
      setStatus("Changes saved.");
    } catch {
      setReview(null);
      setError(true);
      setStatus(
        "Changes could not be saved. Review the current revision and retry.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="nf-box nf-stack nf-life">
      <div className="nf-row">
        <strong>{roleName}</strong>
        <code>{revision}</code>
      </div>
      <PermissionsMatrix
        resources={displayed}
        actions={actions}
        disabled={busy}
        onEdit={(edit) => update([edit])}
      />
      <fieldset className="nf-row nf-form-row" disabled={busy}>
        <legend>Bulk edit across resources</legend>
        <Field label="Action">
          <Select
            value={bulkAction}
            onChange={(event) => setBulkAction(event.target.value)}
          >
            <option value="">Choose an action</option>
            {actions.map((action) => (
              <option value={action.id} key={action.id}>
                {action.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Permission">
          <Select
            value={bulkState}
            onChange={(event) =>
              setBulkState(event.target.value as EditablePermission)
            }
          >
            {(["unset", "granted", "denied"] as const).map((state) => (
              <option key={state} value={state}>
                {stateLabels[state]}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          disabled={!actions.some((action) => action.id === bulkAction)}
          onClick={() =>
            update(
              resources
                .filter((resource) =>
                  editable(resource.permissions[bulkAction]),
                )
                .map((resource) => ({
                  resourceId: resource.id,
                  actionId: bulkAction,
                  state: bulkState,
                })),
            )
          }
        >
          Stage bulk edit
        </Button>
      </fieldset>
      {status && (
        <Notice
          role={error ? "alert" : "status"}
          tone={error ? "danger" : "success"}
        >
          {status}
        </Notice>
      )}
      {reviewed && (
        <section aria-label="Privilege changes">
          <strong>Privilege changes</strong>
          <ul>
            {changes.map((change) => (
              <li key={editKey(change.resourceId, change.actionId)}>
                {change.resourceLabel} · {change.actionLabel} ·{" "}
                {stateLabels[change.previous]} → {stateLabels[change.state]}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="nf-row">
        {reviewed ? (
          <Button tone="primary" isLoading={busy} onClick={save}>
            Save changes
          </Button>
        ) : (
          <Button
            disabled={!changes.length || busy}
            onClick={() => setReview(signature)}
          >
            Review changes ({changes.length})
          </Button>
        )}
        <Button
          disabled={!changes.length || busy}
          onClick={() => {
            setDraft({});
            setReview(null);
            setStatus("");
            setError(false);
          }}
        >
          Discard edits
        </Button>
      </div>
    </div>
  );
}

export type AccessAssignment = {
  id: string;
  name: string;
  scope: string;
  effect: "grant" | "deny";
  inheritedVia?: string[];
  href?: string;
};
export type EffectiveAccessInspectorProps = {
  principal: string;
  resource: string;
  action: string;
  decision: "allowed" | "denied" | "unknown";
  assignments: AccessAssignment[];
};

export function EffectiveAccessInspector({
  principal,
  resource,
  action,
  decision,
  assignments,
}: EffectiveAccessInspectorProps) {
  const states = {
    allowed: ["Allowed", "success"],
    denied: ["Denied", "danger"],
    unknown: ["Unknown", "neutral"],
  } as const;
  const [label, status] = states[decision];
  return (
    <section className="nf-box nf-stack nf-life" aria-label="Effective access">
      <div className="nf-row">
        <strong>
          {action} · {resource}
        </strong>
        <StatusIndicator status={status}>{label}</StatusIndicator>
      </div>
      <span>Principal · {principal}</span>
      {decision === "unknown" && (
        <p>The application has no decision for this request.</p>
      )}
      {assignments.length ? (
        <ul className="nf-stack">
          {assignments.map((assignment) => (
            <li key={assignment.id}>
              <div className="nf-row">
                <StatusIndicator
                  status={assignment.effect === "deny" ? "danger" : "info"}
                >
                  {assignment.effect === "deny"
                    ? "Explicit deny"
                    : assignment.inheritedVia?.length
                      ? "Inherited grant"
                      : "Explicit grant"}
                </StatusIndicator>
                {assignment.href ? (
                  <a href={assignment.href}>{assignment.name}</a>
                ) : (
                  <strong>{assignment.name}</strong>
                )}
              </div>
              <div>Scope · {assignment.scope}</div>
              {!!assignment.inheritedVia?.length && (
                <div>
                  Inherited through {assignment.inheritedVia.join(" → ")}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>No assignments were supplied for this decision.</p>
      )}
    </section>
  );
}
