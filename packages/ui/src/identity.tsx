"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import * as english from "./catalog.js";
import { keepFocus } from "./focus.js";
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

const states = [
  "granted",
  "inherited",
  "denied",
  "unset",
  "unavailable",
] as const;
const choices = ["unset", "granted", "denied"] as const;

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
  const hint = useId();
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

  // The legend explains the states in the table, and the ones people can choose.
  const used = new Set<PermissionState>(onEdit ? choices : []);
  for (const { permissions } of resources)
    for (const { id } of actions) used.add(permissions[id]?.state ?? "unset");

  return (
    <div
      {...rootAttributes(host, "permissions-matrix", "nf-box nf-stack nf-life")}
    >
      <div
        className="nf-overflow"
        tabIndex={0}
        role="region"
        aria-label={t("scrollArea")}
        aria-describedby={onEdit && hint}
      >
        <table aria-label={t("label")} className="nf-matrix">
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
                <th scope="row" title={resource.label}>
                  {resource.label}
                </th>
                {actions.map((action, column) => {
                  const cell = resource.permissions[action.id];
                  const state = cell?.state ?? "unset";
                  return (
                    <td key={action.id}>
                      <div className="nf-permission">
                        {onEdit && editable(cell) ? (
                          <Select
                            className="nf-permission-select"
                            aria-label={resource.label + " · " + action.label}
                            data-status={tone[state]}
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
                            {choices.map((option) => (
                              <option key={option} value={option}>
                                {t(option)}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <StatusIndicator status={tone[state]}>
                            {t(state)}
                          </StatusIndicator>
                        )}
                        {cell?.source && (
                          <span
                            className="nf-permission-source"
                            title={cell.source}
                          >
                            {cell.source}
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="nf-legend" aria-label={t("legend")}>
        {states
          .filter((state) => used.has(state))
          .map((state) => (
            <li key={state} data-status={tone[state]}>
              <span aria-hidden="true" className="nf-dot" />
              <span>
                <strong>{t(state)}</strong> {t(`${state}Hint`)}
              </span>
            </li>
          ))}
      </ul>
      {onEdit && (
        <div className="nf-supporting" id={hint}>
          {t("keyboardHint")}
        </div>
      )}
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
  // A save usually brings a new revision, which starts a new draft. The result
  // and the focus are kept here, so that they outlive the old one.
  const root = useRef<HTMLDivElement>(null);
  const [savedRole, setSavedRole] = useState<string>();
  return (
    <RoleDraft
      key={JSON.stringify([props.roleName, props.revision])}
      {...props}
      root={root}
      saved={savedRole === props.roleName}
      onSaved={(saved) => setSavedRole(saved ? props.roleName : undefined)}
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
  root,
  saved,
  onSaved,
  ...host
}: RoleEditorProps & {
  root: RefObject<HTMLDivElement | null>;
  saved: boolean;
  onSaved: (saved: boolean) => void;
}) {
  const { t } = useCopy("RoleEditor", english.RoleEditor, messages);
  const [draft, setDraft] = useState<Record<string, EditablePermission>>({});
  const [bulkAction, setBulkAction] = useState("");
  const [bulkState, setBulkState] = useState<EditablePermission>("unset");
  const [review, setReview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const heading = useId();
  const summary = useRef<HTMLDivElement>(null);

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
  // Pressing Enter twice must not save changes that nobody has read.
  useEffect(() => {
    if (reviewed) summary.current?.focus();
  }, [reviewed]);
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
    setFailed(false);
    onSaved(false);
  }

  async function save() {
    if (!reviewed || !changes.length || busy) return;
    setBusy(true);
    setFailed(false);
    onSaved(false);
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
      onSaved(true);
    } catch {
      setReview(null);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const matrix = () =>
    root.current?.querySelector<HTMLElement>(".nf-overflow");
  const discard = async () => {
    setDraft({});
    setReview(null);
    setFailed(false);
  };
  return (
    <div
      {...rootAttributes(
        host,
        "role-editor",
        "nf-box nf-life nf-sections nf-flat",
      )}
      ref={root}
    >
      <div className="nf-section">
        <div className="nf-section-head">
          <strong>{roleName}</strong>
          <code className="nf-muted">{revision}</code>
        </div>
        <PermissionsMatrix
          resources={displayed}
          actions={actions}
          disabled={busy}
          onEdit={(edit) => update([edit])}
        />
      </div>
      <div className="nf-section">
        <fieldset className="nf-role-bulk" disabled={busy}>
          <legend>{t("bulkEdit")}</legend>
          <div className="nf-row nf-form-row">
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
                {choices.map((state) => (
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
          </div>
        </fieldset>
        {reviewed && (
          <div
            ref={summary}
            role="region"
            tabIndex={-1}
            aria-labelledby={heading}
            className="nf-role-review"
          >
            <strong id={heading}>{t("privilegeChanges")}</strong>
            <ul className="nf-ranges">
              {changes.map((change) => (
                <li key={editKey(change.resourceId, change.actionId)}>
                  <span>
                    {change.resourceLabel} · {change.actionLabel}
                  </span>
                  <span className="nf-permission-change">
                    <StatusIndicator status={tone[change.previous]}>
                      {t(change.previous)}
                    </StatusIndicator>
                    {" → "}
                    <StatusIndicator status={tone[change.state]}>
                      {t(change.state)}
                    </StatusIndicator>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(failed || saved) && (
          <Notice
            role={failed ? "alert" : "status"}
            tone={failed ? "danger" : "success"}
          >
            {t(failed ? "saveFailed" : "saved")}
          </Notice>
        )}
        <div className="nf-panel-foot">
          <Button
            disabled={!changes.length || busy}
            onClick={() => keepFocus(root.current, discard, matrix)}
          >
            {t("discard")}
          </Button>
          {reviewed ? (
            <Button
              key="save"
              tone="primary"
              isLoading={busy}
              onClick={() => keepFocus(root.current, save, matrix)}
            >
              {t("save")}
            </Button>
          ) : (
            <Button
              key="review"
              tone="primary"
              disabled={!changes.length || busy}
              onClick={() => setReview(signature)}
            >
              {t("review", { count: changes.length })}
            </Button>
          )}
        </div>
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
  const outcome = {
    allowed: "success",
    denied: "danger",
    unknown: "neutral",
  } as const;
  const id = useId();
  // What decided comes first.
  const effects =
    decision === "allowed"
      ? (["grant", "deny"] as const)
      : (["deny", "grant"] as const);
  return (
    <section
      aria-label={t("label")}
      {...rootAttributes(
        host,
        "effective-access-inspector",
        "nf-box nf-life nf-sections",
      )}
    >
      <div className="nf-section nf-access" data-decision={decision}>
        <StatusIndicator status={outcome[decision]}>
          {t(decision)}
        </StatusIndicator>
        <div>
          <strong>
            {action} · {resource}
          </strong>
          <div className="nf-supporting">{t("principal", { principal })}</div>
        </div>
        {decision === "unknown" && (
          <div className="nf-supporting">{t("noDecision")}</div>
        )}
      </div>
      {assignments.length ? (
        effects.map((effect) => {
          const items = assignments.filter((item) => item.effect === effect);
          return (
            !!items.length && (
              <div className="nf-section" key={effect}>
                <strong id={id + effect}>
                  {t(effect === "deny" ? "denies" : "grants")}
                </strong>
                <ul className="nf-assignments" aria-labelledby={id + effect}>
                  {items.map((assignment) => (
                    <li key={assignment.id}>
                      <div>
                        {assignment.href ? (
                          <a href={assignment.href}>{assignment.name}</a>
                        ) : (
                          <strong>{assignment.name}</strong>
                        )}
                        <div className="nf-supporting">
                          {t("scope", { scope: assignment.scope })}
                        </div>
                        {!!assignment.inheritedVia?.length && (
                          <div className="nf-supporting">
                            {t("inheritedThrough", {
                              path: assignment.inheritedVia.join(" → "),
                            })}
                          </div>
                        )}
                      </div>
                      <StatusIndicator
                        status={
                          effect === "deny"
                            ? "danger"
                            : assignment.inheritedVia?.length
                              ? "info"
                              : "success"
                        }
                      >
                        {t(
                          effect === "deny"
                            ? "explicitDeny"
                            : assignment.inheritedVia?.length
                              ? "inheritedGrant"
                              : "explicitGrant",
                        )}
                      </StatusIndicator>
                    </li>
                  ))}
                </ul>
              </div>
            )
          );
        })
      ) : (
        <div className="nf-section nf-supporting">{t("empty")}</div>
      )}
    </section>
  );
}
