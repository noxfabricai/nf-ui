"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Button, StatusIndicator } from "./primitives.js";
import { ConfirmDialog, Dialog } from "./dialog.js";
import { Checkbox, Field, Select, TextArea, TextInput } from "./forms.js";
import { Notice } from "./layout.js";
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
        <Checkbox
          key={scope.id}
          label={scope.label}
          checked={selected.includes(scope.id)}
          onChange={(e) =>
            onChange(
              e.target.checked
                ? [...selected, scope.id]
                : selected.filter((id) => id !== scope.id),
            )
          }
        />
      ))}
    </fieldset>
  );
}

function SecretDialog({
  secret,
  onClose,
  returnFocusRef,
}: {
  secret: string;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog
      title="Credential value"
      description="Store this value securely before dismissing it."
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      footer={<Button onClick={onClose}>Dismiss value</Button>}
    >
      <code className="nf-secret">{secret}</code>
    </Dialog>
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
const operationFailed =
  "Could not complete the credential operation. Refresh key metadata before retrying.";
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
  // The control that opened a dialog, or the table once that control is disabled.
  const origin = useRef<HTMLElement | null>(null);
  const table = useRef<HTMLDivElement>(null);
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
        // The host may disable or remove the row before this resolves.
        const opener = origin.current;
        origin.current = table.current;
        try {
          await onRevoke(key!.id);
        } catch (reason) {
          origin.current = opener;
          throw reason;
        }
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
    } catch (reason) {
      // The confirmation dialog shows its own message.
      if (mode !== "create") throw reason;
      setError(operationFailed);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="nf-box nf-stack nf-life">
      <div className="nf-overflow" ref={table} tabIndex={-1}>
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
                      disabled={k.rotationState === "revoked"}
                      onClick={(e) => {
                        origin.current = e.currentTarget;
                        setMessage("");
                        setConfirmation({ id: k.id, action: "rotate" });
                      }}
                    >
                      Rotate {k.name}
                    </Button>
                    <Button
                      disabled={k.rotationState === "revoked"}
                      onClick={(e) => {
                        origin.current = e.currentTarget;
                        setMessage("");
                        setConfirmation({ id: k.id, action: "revoke" });
                      }}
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
        <ConfirmDialog
          title={`Confirm ${confirmation.action} for ${key.name}?`}
          description={
            confirmation.action === "revoke"
              ? "Clients that use this key will lose access."
              : "A new value is created and shown once."
          }
          tone={confirmation.action === "revoke" ? "danger" : "primary"}
          confirmLabel={"Confirm " + confirmation.action}
          errorMessage={operationFailed}
          returnFocusRef={origin}
          onConfirm={() => execute(confirmation.action)}
          onCancel={() => setConfirmation(undefined)}
        />
      )}
      {confirmation && !key && !busy && (
        <p role="status">The key is no longer available for this action.</p>
      )}
      <form
        className="nf-stack"
        onSubmit={(e) => {
          e.preventDefault();
          origin.current = (e.nativeEvent as SubmitEvent).submitter;
          void execute("create");
        }}
      >
        <fieldset className="nf-stack" disabled={busy}>
          <legend>Create an API key</legend>
          <Field label="Key name" required>
            <TextInput
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label="Environment" required>
            <Select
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
            </Select>
          </Field>
          <Field label="Expiry date (UTC)" required>
            <TextInput
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
            />
          </Field>
          <ScopePicker
            scopes={scopes}
            selected={validIds}
            onChange={setSelected}
          />
          <Field
            label="Network restrictions"
            optional
            hint="One IPv4 or IPv6 range per line."
          >
            <TextArea
              code
              value={form.networks}
              onChange={(e) => setForm({ ...form, networks: e.target.value })}
            />
          </Field>
          <div>
            <Button type="submit" tone="primary">
              Create key
            </Button>
          </div>
        </fieldset>
      </form>
      {error && (
        <Notice role="alert" tone="danger">
          {error}
        </Notice>
      )}
      {message && (
        <Notice role="status" tone="success">
          {message}
        </Notice>
      )}
      {shown && (
        <SecretDialog
          secret={shown}
          onClose={destroy}
          returnFocusRef={origin}
        />
      )}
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
