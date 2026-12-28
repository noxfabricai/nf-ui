"use client";

import { useState, type KeyboardEvent } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { Field, Select } from "./forms.js";
import { EmptyState, Notice } from "./layout.js";
import { rootAttributes, type RootProps } from "./root.js";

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

export type PermissionsMatrixProps = RootProps & {
  resources: PermissionResource[];
  actions: PermissionAction[];
  onEdit?: (edit: PermissionEdit) => void;
  disabled?: boolean;
  messages?: MessageOverrides<"PermissionsMatrix">;
};

export function PermissionsMatrix({
  resources,
  actions,
  onEdit,
  disabled,
  messages,
  ...host
}: PermissionsMatrixProps) {
  const { t } = useCopy(
    "PermissionsMatrix",
    english.PermissionsMatrix,
    messages,
  );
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
    return (
      <div {...rootAttributes(host, "permissions-matrix")}>
        <EmptyState role="status" title={t("empty")} />
      </div>
    );
  }

  return (
    <div
      {...rootAttributes(host, "permissions-matrix", "nf-box nf-stack nf-life")}
    >
      {onEdit && <small>{t("keyboardHint")}</small>}
      <div
        className="nf-overflow"
        tabIndex={0}
        role="region"
        aria-label={t("scrollArea")}
      >
        <table aria-label={t("label")}>
          <thead>
            <tr>
              <th scope="col">{t("resource")}</th>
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
                                {t(option)}
                              </option>
                            ),
                          )}
                        </Select>
                      ) : (
                        <StatusIndicator status={tone[state]}>
                          {t(state)}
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

export type RoleEditorProps = RootProps & {
  roleName: string;
  revision: string;
  resources: PermissionResource[];
  actions: PermissionAction[];
  onSave: (changes: PermissionEdit[], revision: string) => Promise<void>;
  messages?: MessageOverrides<"RoleEditor">;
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
  messages,
  ...host
}: RoleEditorProps) {
  const { t } = useCopy("RoleEditor", english.RoleEditor, messages);
  const [draft, setDraft] = useState<Record<string, EditablePermission>>({});
  const [bulkAction, setBulkAction] = useState("");
  const [bulkState, setBulkState] = useState<EditablePermission>("unset");
  const [review, setReview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"" | "saved" | "saveFailed">("");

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
  }

  async function save() {
    if (!reviewed || !changes.length || busy) return;
    setBusy(true);
    setStatus("");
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
      setStatus("saved");
    } catch {
      setReview(null);
      setStatus("saveFailed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div {...rootAttributes(host, "role-editor", "nf-box nf-stack nf-life")}>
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
        <legend>{t("bulkEdit")}</legend>
        <Field label={t("action")}>
          <Select
            value={bulkAction}
            onChange={(event) => setBulkAction(event.target.value)}
          >
            <option value="">{t("chooseAction")}</option>
            {actions.map((action) => (
              <option value={action.id} key={action.id}>
                {action.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("permission")}>
          <Select
            value={bulkState}
            onChange={(event) =>
              setBulkState(event.target.value as EditablePermission)
            }
          >
            {(["unset", "granted", "denied"] as const).map((state) => (
              <option key={state} value={state}>
                {t(state)}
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
          {t("stage")}
        </Button>
      </fieldset>
      {status && (
        <Notice
          role={status === "saveFailed" ? "alert" : "status"}
          tone={status === "saveFailed" ? "danger" : "success"}
        >
          {t(status)}
        </Notice>
      )}
      {reviewed && (
        <section aria-label={t("privilegeChanges")}>
          <strong>{t("privilegeChanges")}</strong>
          <ul>
            {changes.map((change) => (
              <li key={editKey(change.resourceId, change.actionId)}>
                {change.resourceLabel} · {change.actionLabel} ·{" "}
                {t(change.previous)} → {t(change.state)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="nf-row">
        {reviewed ? (
          <Button tone="primary" isLoading={busy} onClick={save}>
            {t("save")}
          </Button>
        ) : (
          <Button
            disabled={!changes.length || busy}
            onClick={() => setReview(signature)}
          >
            {t("review", { count: changes.length })}
          </Button>
        )}
        <Button
          disabled={!changes.length || busy}
          onClick={() => {
            setDraft({});
            setReview(null);
            setStatus("");
          }}
        >
          {t("discard")}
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
export type EffectiveAccessInspectorProps = RootProps & {
  principal: string;
  resource: string;
  action: string;
  decision: "allowed" | "denied" | "unknown";
  assignments: AccessAssignment[];
  messages?: MessageOverrides<"EffectiveAccessInspector">;
};

export function EffectiveAccessInspector({
  principal,
  resource,
  action,
  decision,
  assignments,
  messages,
  ...host
}: EffectiveAccessInspectorProps) {
  const { t } = useCopy(
    "EffectiveAccessInspector",
    english.EffectiveAccessInspector,
    messages,
  );
  const states = {
    allowed: "success",
    denied: "danger",
    unknown: "neutral",
  } as const;
  return (
    <section
      aria-label={t("label")}
      {...rootAttributes(
        host,
        "effective-access-inspector",
        "nf-box nf-stack nf-life",
      )}
    >
      <div className="nf-row">
        <strong>
          {action} · {resource}
        </strong>
        <StatusIndicator status={states[decision]}>
          {t(decision)}
        </StatusIndicator>
      </div>
      <span>{t("principal", { principal })}</span>
      {decision === "unknown" && <p>{t("noDecision")}</p>}
      {assignments.length ? (
        <ul className="nf-stack">
          {assignments.map((assignment) => (
            <li key={assignment.id}>
              <div className="nf-row">
                <StatusIndicator
                  status={assignment.effect === "deny" ? "danger" : "info"}
                >
                  {t(
                    assignment.effect === "deny"
                      ? "explicitDeny"
                      : assignment.inheritedVia?.length
                        ? "inheritedGrant"
                        : "explicitGrant",
                  )}
                </StatusIndicator>
                {assignment.href ? (
                  <a href={assignment.href}>{assignment.name}</a>
                ) : (
                  <strong>{assignment.name}</strong>
                )}
              </div>
              <div>{t("scope", { scope: assignment.scope })}</div>
              {!!assignment.inheritedVia?.length && (
                <div>
                  {t("inheritedThrough", {
                    path: assignment.inheritedVia.join(" → "),
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{t("empty")}</p>
      )}
    </section>
  );
}
