"use client";
import {
  useState,
  useRef,
  useEffect,
  useId,
  useLayoutEffect,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { formatNumber } from "./format-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { ConfirmDialog, Dialog } from "./dialog.js";
import { keepFocus } from "./focus.js";
import { Checkbox, Field, Select, TextInput } from "./forms.js";
import { DiffViewer } from "./configuration.js";
import { summarizePlan, type ChangePlan } from "./lifecycle-models.js";
import { rootAttributes, type RootProps } from "./root.js";
export type ChangePreviewProps = RootProps & {
  revision: string;
  preview: (revision: string, signal: AbortSignal) => Promise<ChangePlan>;
  onApply: (planId: string, revision: string) => Promise<void>;
  actionLabel?: string;
  label?: ReactNode;
  messages?: MessageOverrides<"ChangePreview">;
};
const planActions = ["create", "replace", "update", "delete"] as const;
const actionTones = {
  create: "success",
  replace: "warning",
  update: "info",
  delete: "danger",
} as const;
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
  onApply,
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
  const root = useRef<HTMLDivElement>(null),
    previewButton = useRef<HTMLButtonElement>(null);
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
        await onApply(plan.id, revision);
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
  const start = (commit: boolean) =>
    keepFocus(
      root.current,
      () => run(commit),
      () => previewButton.current,
    );
  return (
    <div
      {...rootAttributes(host, "change-preview", "nf-box nf-stack nf-life")}
      ref={root}
    >
      <div className="nf-section-head">
        <strong>{t("title")}</strong>
        <code>{label}</code>
        <span className="nf-spacer" />
        <Button
          ref={previewButton}
          size="small"
          isLoading={stage === "preview"}
          disabled={busy || stage === "done"}
          onClick={() => start(false)}
        >
          {t(stage === "preview" ? "checking" : plan ? "refresh" : "preview")}
        </Button>
      </div>
      {error && <span role="alert">{t(error)}</span>}
      {plan && counts && (
        <>
          <div className="nf-plan-summary">
            <ul className="nf-facts" aria-label={t("summary")}>
              {planActions.map((action) => (
                <li key={action} data-zero={!counts[action] || undefined}>
                  {t(action)} <strong>{number(counts[action])}</strong>
                </li>
              ))}
            </ul>
            <div className="nf-facts">
              <span>{t("downtime", { minutes: plan.downtimeMinutes })}</span>
              <span>
                {t("monthlyChange", { amount: formatDelta(plan, locale) })}
              </span>
            </div>
          </div>
          {plan.changes.length ? (
            <ul
              className="nf-plan-changes"
              aria-label={t("changes")}
              tabIndex={0}
            >
              {plan.changes.map((c, i) => (
                <li key={i}>
                  <StatusIndicator status={actionTones[c.action] ?? "neutral"}>
                    {t(c.action)}
                  </StatusIndicator>
                  <code>{c.resource}</code>
                </li>
              ))}
            </ul>
          ) : (
            <span className="nf-supporting">{t("noChanges")}</span>
          )}
        </>
      )}
      {stage === "done" ? (
        <strong role="status">{t("applied")}</strong>
      ) : (
        <div className="nf-dialog-footer">
          {!!plan?.changes.length && (
            <Checkbox
              label={t("reviewed")}
              checked={reviewed}
              disabled={busy}
              onChange={(e) => setReviewed(e.target.checked)}
            />
          )}
          <Button
            tone="primary"
            isLoading={stage === "apply"}
            disabled={!reviewed || !plan?.changes.length || busy}
            onClick={() => start(true)}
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
  onRollback: (from: string, to: string, planId: string) => Promise<void>;
  messages?: MessageOverrides<"DeploymentManager">;
};
export function DeploymentManager({
  current,
  versions,
  stages,
  mask,
  preview,
  onRollback,
  messages,
  ...host
}: DeploymentManagerProps) {
  const { t, number } = useCopy(
    "DeploymentManager",
    english.DeploymentManager,
    messages,
  );
  const id = useId();
  const [target, setTarget] = useState(""),
    [complete, setComplete] = useState(""),
    [busy, setBusy] = useState(false);
  const chosen = versions.find((v) => v.id === target && v.id !== current.id);
  const others = versions.filter((v) => v.id !== current.id);
  return (
    <div
      {...rootAttributes(
        host,
        "deployment-manager",
        "nf-box nf-life nf-flat nf-sections",
      )}
    >
      <div className="nf-section">
        <strong>{t("current", { revision: current.id })}</strong>
      </div>
      <div className="nf-section" role="group" aria-labelledby={id + "-stages"}>
        <strong id={id + "-stages"}>{t("stages")}</strong>
        {stages.length ? (
          <ul className="nf-stages">
            {stages.map((s) => (
              <li key={s.id} data-failed={!!s.failure || undefined}>
                <span>{s.label}</span>
                <progress aria-label={s.label} max={100} value={s.progress} />
                <span>{number(s.progress)}%</span>
                {(s.failure || s.operation) && (
                  <div className="nf-row">
                    {s.failure && (
                      <span role="alert">
                        <StatusIndicator status="danger">
                          {s.failure}
                        </StatusIndicator>
                      </span>
                    )}
                    {s.operation && (
                      <a href={s.operation.href}>{s.operation.label}</a>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <span className="nf-supporting">{t("noStages")}</span>
        )}
      </div>
      <div
        className="nf-section"
        role="group"
        aria-labelledby={id + "-recovery"}
      >
        <strong id={id + "-recovery"}>{t("recoverySection")}</strong>
        {others.length || target ? (
          <Field label={t("recovery")} className="nf-recovery">
            <Select
              value={target}
              disabled={busy}
              onChange={(e) => {
                setTarget(e.target.value);
                setComplete("");
              }}
            >
              <option value="">{t("choose")}</option>
              {others.map((v) => (
                <option key={v.id}>{v.id}</option>
              ))}
            </Select>
          </Field>
        ) : (
          <span className="nf-supporting">{t("noVersions")}</span>
        )}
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
                onApply={async (id) => {
                  setBusy(true);
                  try {
                    await onRollback(current.id, chosen.id, id);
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
  /** Reject with an Error to show its message as the reason of the failure. */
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
/** Text with the resource name in monospace, wherever the message puts it. */
function withName(text: string, mark: string, resource: string) {
  return text
    .split(mark)
    .flatMap((part, i) =>
      i ? [<code key={i}>{resource}</code>, part] : [part],
    );
}
const nameMark = "\u0000";
class NotVerified extends Error {}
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
  const [busy, setBusy] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);
  const matches = severity === "standard" || (!!resource && name === resource);
  const canDelete = matches && (!reason?.required || !!note.trim());
  async function confirm() {
    setBusy(true);
    try {
      if (reauthenticate && !(await reauthenticate())) throw new NotVerified();
      if (reason) await onDelete(note.trim() || undefined);
      else await onDelete();
    } finally {
      setBusy(false);
    }
  }
  function explain(error: unknown) {
    if (error instanceof NotVerified) return t("notVerified");
    return error instanceof Error && error.message
      ? t("failedReason", { reason: error.message })
      : t("failed");
  }
  return (
    <ConfirmDialog
      {...rootAttributes(host, "dialog")}
      title={t("title", { resource })}
      description={
        dependencies.length
          ? t("description", { count: dependencies.length, resource })
          : t("noDependents")
      }
      tone="danger"
      confirmLabel={t("confirm", { resource })}
      confirmDisabled={!canDelete}
      submitOnEnter
      errorMessage={explain}
      initialFocusRef={firstField}
      onConfirm={confirm}
      onCancel={onCancel}
    >
      {!!dependencies.length && (
        <ul className="nf-dependents" aria-label={t("dependents")} tabIndex={0}>
          {dependencies.map((dep, i) => (
            <li key={i}>{dep}</li>
          ))}
        </ul>
      )}
      {reason && (
        <Field label={t("reason")} required={reason.required} disabled={busy}>
          <TextInput
            ref={firstField}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      )}
      {severity === "high" && (
        <Field
          label={withName(
            t("typeName", { resource: nameMark }),
            nameMark,
            resource,
          )}
          disabled={busy}
        >
          <CopyButton
            iconOnly
            size="small"
            className="nf-field-action"
            text={resource}
            label={t("copyName")}
          />
          <TextInput
            ref={reason ? undefined : firstField}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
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
  const stay = useRef<HTMLButtonElement>(null);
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
      initialFocusRef={stay}
      footer={
        <>
          <Button
            className="nf-discard"
            disabled={busy}
            onClick={() => onLeave("discard")}
          >
            {t("discard")}
          </Button>
          <Button ref={stay} disabled={busy} onClick={onCancel}>
            {t("cancel")}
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
