"use client";
import {
  useState,
  useRef,
  useEffect,
  useId,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { Button, StatusIndicator } from "./primitives.js";
import { DiffViewer } from "./configuration.js";
import { summarizePlan, type ChangePlan } from "./lifecycle-models.js";
export type ChangePreviewProps = {
  revision: string;
  preview: (revision: string, signal: AbortSignal) => Promise<ChangePlan>;
  apply: (planId: string, revision: string) => Promise<void>;
  actionLabel?: string;
  label?: ReactNode;
};
export function ChangePreview(props: ChangePreviewProps) {
  return <Plan key={props.revision} {...props} />;
}
function Plan({
  revision,
  preview,
  apply,
  actionLabel = "Apply changes",
  label = revision,
}: ChangePreviewProps) {
  const [plan, setPlan] = useState<ChangePlan>(),
    [reviewed, setReviewed] = useState(false),
    [stage, setStage] = useState<"idle" | "preview" | "apply" | "done">("idle"),
    [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const busy = stage === "apply" || stage === "preview";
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
        setError(
          commit
            ? "Plan expired or request rejected. Refresh the preview before retrying."
            : "Could not preview changes. Try again.",
        );
      }
    } finally {
      pending.current = null;
    }
  }
  return (
    <div className="nf-box nf-stack nf-life">
      <div className="nf-row">
        <strong>Change plan</strong>
        <code>{label}</code>
        <Button disabled={busy || stage === "done"} onClick={() => run(false)}>
          {stage === "preview"
            ? "Checking…"
            : plan
              ? "Refresh preview"
              : "Preview changes"}
        </Button>
      </div>
      {error && <span role="alert">{error}</span>}
      {plan && (
        <>
          <div className="nf-counts">
            {Object.entries(summarizePlan(plan)).map(([action, n]) => (
              <div key={action}>
                <strong>{n}</strong>
                {action}
              </div>
            ))}
          </div>
          <div>
            Downtime · {plan.downtimeMinutes} min · Monthly change ·{" "}
            {plan.monthlyDelta >= 0 ? "+" : ""}
            {plan.monthlyDelta.toFixed(2)} {plan.currency}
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
                {c.action}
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
              I reviewed this plan
            </label>
          )}
        </>
      )}
      {stage === "done" ? (
        <strong role="status">Changes applied</strong>
      ) : (
        <div>
          <Button
            tone="primary"
            disabled={!reviewed || !plan?.changes.length || busy}
            onClick={() => run(true)}
          >
            {stage === "apply" ? "Applying…" : actionLabel}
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
export type DeploymentManagerProps = {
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
};
export function DeploymentManager({
  current,
  versions,
  stages,
  mask,
  preview,
  rollback,
}: DeploymentManagerProps) {
  const [target, setTarget] = useState(""),
    [complete, setComplete] = useState(""),
    [busy, setBusy] = useState(false);
  const chosen = versions.find((v) => v.id === target && v.id !== current.id);
  return (
    <div className="nf-box nf-stack nf-life">
      <strong>Current revision · {current.id}</strong>
      {stages.map((s) => (
        <div className="nf-row" key={s.id}>
          <span>{s.label}</span>
          <progress aria-label={s.label} max={100} value={s.progress} />
          {s.progress}%{s.failure && <span role="alert">{s.failure}</span>}
          {s.operation && <a href={s.operation.href}>{s.operation.label}</a>}
        </div>
      ))}
      <label>
        Recovery version{" "}
        <select
          value={target}
          disabled={busy}
          onChange={(e) => {
            setTarget(e.target.value);
            setComplete("");
          }}
        >
          <option value="">Choose a revision</option>
          {versions
            .filter((v) => v.id !== current.id)
            .map((v) => (
              <option key={v.id}>{v.id}</option>
            ))}
        </select>
      </label>
      {complete ? (
        <div role="status">Rollback accepted · {complete}</div>
      ) : target && !chosen ? (
        <div role="alert">
          This revision is stale. Choose a different version.
        </div>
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
              actionLabel="Roll back"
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

function GuardDialog({
  title,
  children,
  busy,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  busy: boolean;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    heading = useId();
  useEffect(() => {
    const element = ref.current!,
      focus = document.activeElement as HTMLElement;
    element.showModal();
    return () => {
      element.close();
      focus?.focus();
    };
  }, []);
  return (
    <dialog
      className="nf-box nf-dialog nf-life"
      ref={ref}
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div className="nf-stack">
        <strong id={heading}>{title}</strong>
        {children}
      </div>
    </dialog>
  );
}
export type DeleteDialogProps = {
  resource: string;
  dependencies: string[];
  severity?: "standard" | "high";
  onDelete: () => Promise<void>;
  onCancel: () => void;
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
  onDelete,
  onCancel,
}: DeleteDialogProps) {
  const [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const matches = severity === "standard" || (!!resource && name === resource);
  async function confirm() {
    if (!matches || busy) return;
    setBusy(true);
    setError(false);
    try {
      await onDelete();
    } catch {
      setBusy(false);
      setError(true);
    }
  }
  return (
    <GuardDialog
      title={"Delete " + resource + "?"}
      busy={busy}
      onCancel={onCancel}
    >
      <div>
        This action cannot be undone. Affected dependencies ·{" "}
        {dependencies.length}
      </div>
      {!!dependencies.length && (
        <ul>
          {dependencies.map((dep, i) => (
            <li key={i}>{dep}</li>
          ))}
        </ul>
      )}
      {severity === "high" && (
        <label>
          Type {resource} to confirm{" "}
          <input
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      )}
      {error && (
        <span role="alert">
          Delete failed. Check the resource and try again.
        </span>
      )}
      <div className="nf-row">
        <Button disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          tone="danger"
          isLoading={busy}
          disabled={!matches}
          onClick={confirm}
        >
          Delete resource
        </Button>
      </div>
    </GuardDialog>
  );
}
export type UnsavedChangesGuardProps = {
  dirty: boolean;
  pending: boolean;
  onSave: () => Promise<void>;
  onLeave: (choice: "saved" | "discard" | "clean") => void;
  onCancel: () => void;
};
export function UnsavedChangesGuard({
  dirty,
  pending,
  onSave,
  onLeave,
  onCancel,
}: UnsavedChangesGuardProps) {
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
    <GuardDialog title="Unsaved changes" busy={busy} onCancel={onCancel}>
      <div>Save your edits before leaving?</div>
      {error && (
        <span role="alert">Save failed. Your edits are still here.</span>
      )}
      <div className="nf-row">
        <Button disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={busy} onClick={() => onLeave("discard")}>
          Discard
        </Button>
        <Button disabled={busy} tone="primary" onClick={save}>
          Save and leave
        </Button>
      </div>
    </GuardDialog>
  );
}
