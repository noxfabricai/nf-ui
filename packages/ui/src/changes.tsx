"use client";
import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { formatNumber } from "./format-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { ConfirmDialog, Dialog } from "./dialog.js";
import { Field, TextInput } from "./forms.js";
import { DiffViewer } from "./configuration.js";
import { summarizePlan, type ChangePlan } from "./lifecycle-models.js";
import { rootAttributes, type RootProps } from "./root.js";
export type ChangePreviewProps = RootProps & {
  revision: string;
  preview: (revision: string, signal: AbortSignal) => Promise<ChangePlan>;
  apply: (planId: string, revision: string) => Promise<void>;
  actionLabel?: string;
  label?: ReactNode;
  messages?: MessageOverrides<"ChangePreview">;
};
const planActions = ["create", "replace", "update", "delete"] as const;
/** Plans may use units that are not ISO currencies, such as credits. */
function formatDelta(plan: ChangePlan, locale?: string) {
  const { monthlyDelta: value, currency } = plan;
  if (!locale)
    return (value >= 0 ? "+" : "") + value.toFixed(2) + " " + currency;
  if (/^[A-Z]{3}$/i.test(currency))
    return formatNumber(value, locale, {
      style: "currency",
      currency,
      signDisplay: "always",
    });
  return (
    formatNumber(value, locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      signDisplay: "always",
    }) +
    " " +
    currency
  );
}
export function ChangePreview(props: ChangePreviewProps) {
  return <Plan key={props.revision} {...props} />;
}
function Plan({
  revision,
  preview,
  apply,
  actionLabel,
  label = revision,
  messages,
  ...host
}: ChangePreviewProps) {
  const { t, locale, number } = useCopy(
    "ChangePreview",
    english.ChangePreview,
    messages,
  );
  const [plan, setPlan] = useState<ChangePlan>(),
    [reviewed, setReviewed] = useState(false),
    [stage, setStage] = useState<"idle" | "preview" | "apply" | "done">("idle"),
    [error, setError] = useState<"" | "applyFailed" | "previewFailed">("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const busy = stage === "apply" || stage === "preview";
  const counts = plan && summarizePlan(plan);
  async function run(commit: boolean) {
    if (pending.current || stage === "done" || (commit && (!plan || !reviewed)))
      return;
    const controller = new AbortController();
    pending.current = controller;
    setError("");
    setStage(commit ? "apply" : "preview");
    try {
      if (commit && plan) {
        await apply(plan.id, revision);
        if (!controller.signal.aborted) setStage("done");
      } else {
        setPlan(undefined);
        setReviewed(false);
        const next = await preview(revision, controller.signal);
        if (controller.signal.aborted) return;
        if (
          !next?.id ||
          !Array.isArray(next.changes) ||
          !Number.isFinite(next.monthlyDelta) ||
          !Number.isFinite(next.downtimeMinutes)
        )
          throw Error();
        setPlan(next);
        setStage("idle");
      }
    } catch {
      if (!controller.signal.aborted) {
        setPlan(undefined);
        setReviewed(false);
        setStage("idle");
        setError(commit ? "applyFailed" : "previewFailed");
      }
    } finally {
      pending.current = null;
    }
  }
  return (
    <div {...rootAttributes(host, "change-preview", "nf-box nf-stack nf-life")}>
      <div className="nf-row">
        <strong>{t("title")}</strong>
        <code>{label}</code>
        <Button disabled={busy || stage === "done"} onClick={() => run(false)}>
          {t(stage === "preview" ? "checking" : plan ? "refresh" : "preview")}
        </Button>
      </div>
      {error && <span role="alert">{t(error)}</span>}
      {plan && counts && (
        <>
          <div className="nf-counts">
            {planActions.map((action) => (
              <div key={action}>
                <strong>{number(counts[action])}</strong>
                {t(action)}
              </div>
            ))}
          </div>
          <div>
            {t("downtime", { minutes: plan.downtimeMinutes })} ·{" "}
            {t("monthlyChange", { amount: formatDelta(plan, locale) })}
          </div>
          {plan.changes.map((c, i) => (
            <div key={i} className="nf-row">
              <StatusIndicator
                status={
                  c.action === "delete"
                    ? "danger"
                    : c.action === "replace"
                      ? "warning"
                      : "info"
                }
              >
                {t(c.action)}
              </StatusIndicator>
              <code>{c.resource}</code>
            </div>
          ))}
          {stage !== "done" && (
            <label>
              <input
                type="checkbox"
                checked={reviewed}
                disabled={busy}
                onChange={(e) => setReviewed(e.target.checked)}
              />{" "}
              {t("reviewed")}
            </label>
          )}
        </>
      )}
      {stage === "done" ? (
        <strong role="status">{t("applied")}</strong>
      ) : (
        <div>
          <Button
            tone="primary"
            disabled={!reviewed || !plan?.changes.length || busy}
            onClick={() => run(true)}
          >
            {stage === "apply" ? t("applying") : (actionLabel ?? t("apply"))}
          </Button>
        </div>
      )}
    </div>
  );
}
export type Revision = { id: string; config: Record<string, unknown> };
export type DeploymentStage = {
  id: string;
  label: string;
  progress: number;
  failure?: string;
  operation?: { label: string; href: string };
};
export type DeploymentManagerProps = RootProps & {
  current: Revision;
  versions: Revision[];
  stages: DeploymentStage[];
  mask?: string[];
  preview: (
    from: string,
    to: string,
    signal: AbortSignal,
  ) => Promise<ChangePlan>;
  rollback: (from: string, to: string, planId: string) => Promise<void>;
  messages?: MessageOverrides<"DeploymentManager">;
};
export function DeploymentManager({
  current,
  versions,
  stages,
  mask,
  preview,
  rollback,
  messages,
  ...host
}: DeploymentManagerProps) {
  const { t, number } = useCopy(
    "DeploymentManager",
    english.DeploymentManager,
    messages,
  );
  const [target, setTarget] = useState(""),
    [complete, setComplete] = useState(""),
    [busy, setBusy] = useState(false);
  const chosen = versions.find((v) => v.id === target && v.id !== current.id);
  return (
    <div
      {...rootAttributes(host, "deployment-manager", "nf-box nf-stack nf-life")}
    >
      <strong>{t("current", { revision: current.id })}</strong>
      {stages.map((s) => (
        <div className="nf-row" key={s.id}>
          <span>{s.label}</span>
          <progress aria-label={s.label} max={100} value={s.progress} />
          {number(s.progress)}%
          {s.failure && <span role="alert">{s.failure}</span>}
          {s.operation && <a href={s.operation.href}>{s.operation.label}</a>}
        </div>
      ))}
      <label>
        {t("recovery")}{" "}
        <select
          value={target}
          disabled={busy}
          onChange={(e) => {
            setTarget(e.target.value);
            setComplete("");
          }}
        >
          <option value="">{t("choose")}</option>
          {versions
            .filter((v) => v.id !== current.id)
            .map((v) => (
              <option key={v.id}>{v.id}</option>
            ))}
        </select>
      </label>
      {complete ? (
        <div role="status">{t("accepted", { revision: complete })}</div>
      ) : target && !chosen ? (
        <div role="alert">{t("stale")}</div>
      ) : (
        chosen && (
          <>
            <DiffViewer
              before={current.config}
              after={chosen.config}
              mask={mask}
            />
            <ChangePreview
              revision={JSON.stringify([current.id, chosen.id])}
              actionLabel={t("rollBack")}
              label={current.id + " → " + chosen.id}
              preview={(_, signal) => preview(current.id, chosen.id, signal)}
              apply={async (id) => {
                setBusy(true);
                try {
                  await rollback(current.id, chosen.id, id);
                  setComplete(chosen.id);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </>
        )
      )}
    </div>
  );
}

export type DeleteDialogProps = RootProps & {
  resource: string;
  dependencies: string[];
  severity?: "standard" | "high";
  reason?: { required?: boolean };
  /** Return true after the host completes reauthentication. */
  reauthenticate?: () => Promise<boolean>;
  onDelete: (reason?: string) => Promise<void>;
  onCancel: () => void;
  messages?: MessageOverrides<"DeleteDialog">;
};
export function DeleteDialog(props: DeleteDialogProps) {
  return (
    <DeleteConfirmation
      key={JSON.stringify([props.resource, props.dependencies])}
      {...props}
    />
  );
}
function DeleteConfirmation({
  resource,
  dependencies,
  severity = "high",
  reason,
  reauthenticate,
  onDelete,
  onCancel,
  messages,
  ...host
}: DeleteDialogProps) {
  const { t } = useCopy("DeleteDialog", english.DeleteDialog, messages);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const matches = severity === "standard" || (!!resource && name === resource);
  const canDelete = matches && (!reason?.required || !!note.trim());
  async function confirm() {
    if (!canDelete || (reauthenticate && !(await reauthenticate()))) throw new Error();
    if (reason) await onDelete(note.trim() || undefined);
    else await onDelete();
  }
  return (
    <ConfirmDialog
      {...rootAttributes(host, "dialog")}
      title={t("title", { resource })}
      description={t("description", { count: dependencies.length })}
      tone="danger"
      confirmLabel={t("confirm")}
      confirmDisabled={!canDelete}
      errorMessage={t("failed")}
      onConfirm={confirm}
      onCancel={onCancel}
    >
      {!!dependencies.length && (
        <ul>
          {dependencies.map((dep, i) => (
            <li key={i}>{dep}</li>
          ))}
        </ul>
      )}
      {reason && (
        <Field label={t("reason")} required={reason.required}>
          <TextInput value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      )}
      {severity === "high" && (
        <Field label={t("typeName", { resource })}>
          <TextInput
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
      )}
    </ConfirmDialog>
  );
}
export type UnsavedChangesGuardProps = RootProps & {
  dirty: boolean;
  pending: boolean;
  onSave: () => Promise<void>;
  onLeave: (choice: "saved" | "discard" | "clean") => void;
  onCancel: () => void;
  messages?: MessageOverrides<"UnsavedChangesGuard">;
};
export function UnsavedChangesGuard({
  dirty,
  pending,
  onSave,
  onLeave,
  onCancel,
  messages,
  ...host
}: UnsavedChangesGuardProps) {
  const { t } = useCopy(
    "UnsavedChangesGuard",
    english.UnsavedChangesGuard,
    messages,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const handled = useRef(false);
  const activeSave = useRef<symbol | null>(null);
  useLayoutEffect(
    () => () => {
      activeSave.current = null;
    },
    [pending],
  );

  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!pending) {
      handled.current = false;
      setBusy(false);
      setError(false);
    } else if (!dirty && !busy && !handled.current) {
      handled.current = true;
      onLeave("clean");
    }
  }, [pending, dirty, busy, onLeave]);
  async function save() {
    if (activeSave.current) return;
    const request = Symbol();
    activeSave.current = request;
    setBusy(true);
    setError(false);
    try {
      await onSave();
    } catch {
      if (activeSave.current === request) {
        activeSave.current = null;
        setBusy(false);
        setError(true);
      }
      return;
    }
    if (activeSave.current !== request) return;
    activeSave.current = null;
    setBusy(false);
    handled.current = true;
    onLeave("saved");
  }
  if (!pending || (!dirty && !busy)) return null;
  return (
    <Dialog
      {...rootAttributes(host, "dialog")}
      title={t("title")}
      description={t("description")}
      isBusy={busy}
      onClose={onCancel}
      footer={
        <>
          <Button disabled={busy} onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button disabled={busy} onClick={() => onLeave("discard")}>
            {t("discard")}
          </Button>
          <Button isLoading={busy} tone="primary" onClick={save}>
            {t("save")}
          </Button>
        </>
      }
    >
      {error && <span role="alert">{t("failed")}</span>}
    </Dialog>
  );
}
