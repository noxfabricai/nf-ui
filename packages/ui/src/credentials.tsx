"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, StatusIndicator } from "./primitives.js";
import { reviewNetworks } from "./governance-models.js";

type Choice = { id: string; label: string };
export type ScopePickerProps = {
  scopes: Choice[];
  selected: string[];
  onChange: (scopes: string[]) => void;
  disabled?: boolean;
};
export function ScopePicker({
  scopes,
  selected,
  onChange,
  disabled,
}: ScopePickerProps) {
  return (
    <fieldset disabled={disabled} className="nf-row">
      <legend>Scopes</legend>
      {scopes.map((scope) => (
        <label key={scope.id}>
          <input
            type="checkbox"
            checked={selected.includes(scope.id)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...selected, scope.id]
                  : selected.filter((id) => id !== scope.id),
              )
            }
          />{" "}
          {scope.label}
        </label>
      ))}
    </fieldset>
  );
}

function SecretDialog({
  secret,
  onClose,
}: {
  secret: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    node.showModal();
    return () => {
      node.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      className="nf-box nf-dialog nf-life"
      ref={dialog}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="nf-stack">
        <strong id={id}>Credential value</strong>
        <p>Store this value securely before dismissing it.</p>
        <code className="nf-secret">{secret}</code>
        <Button onClick={onClose}>Dismiss value</Button>
      </div>
    </dialog>
  );
}

export type ApiKeyRecord = {
  id: string;
  name: string;
  prefix: string;
  environment: string;
  scopes: string[];
  expiresAt?: string;
  lastUsedAt?: string;
  rotationState: "current" | "due" | "revoked";
};
export type ApiKeyDraft = {
  name: string;
  environment: string;
  scopes: string[];
  expiresAt: string;
  allowlist: string[];
};
export type ApiKeyManagerProps = {
  keys: ApiKeyRecord[];
  scopes: Choice[];
  environments: Choice[];
  onCreate: (input: ApiKeyDraft) => Promise<{ secret: string }>;
  onRotate: (id: string) => Promise<{ secret: string }>;
  onRevoke: (id: string) => Promise<void>;
};
export function ApiKeyManager({
  keys,
  scopes,
  environments,
  onCreate,
  onRotate,
  onRevoke,
}: ApiKeyManagerProps) {
  const [form, setForm] = useState({
    name: "",
    environment: "",
    expiresAt: "",
    networks: "",
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState<{
    id: string;
    action: "rotate" | "revoke";
  }>();
  const [shown, setShown] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const running = useRef(false);
  const destroy = () => setShown("");
  const validIds = selected.filter((id) => scopes.some((s) => s.id === id));
  const key = keys.find(
    (k) => k.id === confirmation?.id && k.rotationState !== "revoked",
  );
  async function execute(mode: "create" | "rotate" | "revoke") {
    if (running.current || shown) return;
    if (mode !== "create" && !key) return;
    let draft: ApiKeyDraft | undefined;
    if (mode === "create") {
      const expiry = Date.parse(form.expiresAt + "T23:59:59Z");
      if (
        !form.name.trim() ||
        !environments.some((e) => e.id === form.environment) ||
        !validIds.length ||
        !Number.isFinite(expiry) ||
        expiry <= Date.now()
      ) {
        setError(
          "Enter a name, environment, at least one scope and a future UTC expiry.",
        );
        return;
      }
      try {
        const result = reviewNetworks(
          form.networks
            .split(/[\n,]+/)
            .map((x) => x.trim())
            .filter(Boolean),
        );
        if (result.issues.length || result.unrestricted) {
          setError("Review overlapping or unrestricted network entries.");
          return;
        }
        draft = {
          name: form.name.trim(),
          environment: form.environment,
          expiresAt: new Date(expiry).toISOString(),
          scopes: validIds,
          allowlist: result.networks,
        };
      } catch {
        setError("Enter valid IPv4 or IPv6 ranges.");
        return;
      }
    }
    running.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "revoke") {
        await onRevoke(key!.id);
        setMessage("Key revoked.");
      } else {
        const result =
          mode === "create" ? await onCreate(draft!) : await onRotate(key!.id);
        if (!result?.secret || typeof result.secret !== "string") throw Error();
        if (mode === "create") {
          setForm({ name: "", environment: "", expiresAt: "", networks: "" });
          setSelected([]);
        }
        setShown(result.secret);
      }
      setConfirmation(undefined);
    } catch {
      setError(
        "Could not complete the credential operation. Refresh key metadata before retrying.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="nf-box nf-stack nf-life">
      <div className="nf-overflow">
        <table aria-label="API keys">
          <thead>
            <tr>
              {[
                "Key",
                "Environment",
                "Scopes",
                "Expiry",
                "Last used",
                "Rotation",
                "Actions",
              ].map((c) => (
                <th scope="col" key={c}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k.id}>
                <th scope="row">
                  {k.name} · <code>{k.prefix}</code>
                </th>
                <td>{k.environment}</td>
                <td>{k.scopes.join(", ")}</td>
                <td>{k.expiresAt ?? "No expiry supplied"}</td>
                <td>{k.lastUsedAt ?? "Never"}</td>
                <td>{k.rotationState}</td>
                <td>
                  <div className="nf-row">
                    <Button
                      disabled={
                        busy || !!shown || k.rotationState === "revoked"
                      }
                      onClick={() =>
                        setConfirmation({ id: k.id, action: "rotate" })
                      }
                    >
                      Rotate {k.name}
                    </Button>
                    <Button
                      disabled={
                        busy || !!shown || k.rotationState === "revoked"
                      }
                      onClick={() =>
                        setConfirmation({ id: k.id, action: "revoke" })
                      }
                    >
                      Revoke {k.name}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {confirmation && key && (
        <div
          className="nf-row"
          role="group"
          aria-label="Confirm credential action"
        >
          Confirm {confirmation.action} for {key.name}?
          <Button
            tone={confirmation.action === "revoke" ? "danger" : "primary"}
            disabled={busy}
            onClick={() => execute(confirmation.action)}
          >
            Confirm {confirmation.action}
          </Button>
          <Button disabled={busy} onClick={() => setConfirmation(undefined)}>
            Cancel
          </Button>
        </div>
      )}
      {confirmation && !key && (
        <p role="status">The key is no longer available for this action.</p>
      )}
      <form
        className="nf-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void execute("create");
        }}
      >
        <fieldset className="nf-stack" disabled={busy || !!shown}>
          <legend>Create an API key</legend>
          <label>
            Key name{" "}
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label>
            Environment{" "}
            <select
              required
              aria-label="Environment"
              value={form.environment}
              onChange={(e) =>
                setForm({ ...form, environment: e.target.value })
              }
            >
              <option value="">Choose an environment</option>
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Expiry date (UTC){" "}
            <input
              required
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
            />
          </label>
          <ScopePicker
            scopes={scopes}
            selected={validIds}
            onChange={setSelected}
          />
          <label>
            Network restrictions{" "}
            <textarea
              value={form.networks}
              onChange={(e) => setForm({ ...form, networks: e.target.value })}
            />
          </label>
          <div>
            <Button type="submit" tone="primary">
              Create key
            </Button>
          </div>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {shown && <SecretDialog secret={shown} onClose={destroy} />}
    </div>
  );
}

export type SecretVersion = {
  id: string;
  createdAt: string;
  expiresAt?: string;
  active: boolean;
  rotationHealth: "healthy" | "due" | "expired";
};
export type SecretManagerProps = {
  name: string;
  versions: SecretVersion[];
  onReveal?: (versionId: string) => Promise<string>;
};
export function SecretManager(props: SecretManagerProps) {
  return <SecretHistory key={props.name} {...props} />;
}
function SecretHistory({ name, versions, onReveal }: SecretManagerProps) {
  const [shown, setShown] = useState<{ version: string; value: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const running = useRef(false);
  const visible =
    shown && versions.some((v) => v.id === shown.version) ? shown : undefined;
  useEffect(() => {
    if (shown && !visible) setShown(undefined);
  }, [shown, visible]);
  async function reveal(version: string) {
    if (!onReveal || running.current || shown) return;
    running.current = true;
    setBusy(true);
    setError(false);
    try {
      const value = await onReveal(version);
      if (typeof value !== "string" || !value) throw Error();
      setShown({ version, value });
    } catch {
      setError(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="nf-box nf-stack nf-life">
      <strong>{name}</strong>
      <div className="nf-overflow">
        <table aria-label="Secret versions">
          <thead>
            <tr>
              {[
                "Version",
                "Created",
                "Expiry",
                "State",
                "Rotation health",
                "Value",
              ].map((x) => (
                <th scope="col" key={x}>
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {versions.map((v) => (
              <tr key={v.id}>
                <th scope="row">{v.id}</th>
                <td>{v.createdAt}</td>
                <td>{v.expiresAt ?? "No expiry supplied"}</td>
                <td>{v.active ? "Active" : "Previous"}</td>
                <td>
                  <StatusIndicator
                    status={
                      v.rotationHealth === "healthy"
                        ? "success"
                        : v.rotationHealth === "due"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {v.rotationHealth}
                  </StatusIndicator>
                </td>
                <td>
                  {onReveal && (
                    <Button
                      disabled={busy || !!shown}
                      onClick={() => reveal(v.id)}
                    >
                      Reveal {v.id}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <p role="alert">The value could not be retrieved.</p>}
      {visible && (
        <SecretDialog
          secret={visible.value}
          onClose={() => setShown(undefined)}
        />
      )}
    </div>
  );
}
