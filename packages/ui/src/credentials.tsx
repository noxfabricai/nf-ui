"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import * as english from "./catalog.js";
import { LiveMessage } from "./live-message.js";
import { Timestamp, useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { ConfirmDialog, Dialog } from "./dialog.js";
import { Checkbox, Field, Select, TextArea, TextInput } from "./forms.js";
import { Notice } from "./layout.js";
import { reviewNetworks } from "./governance-models.js";
import { rootAttributes, type RootProps } from "./root.js";
import { secretDialog } from "./shared-messages.js";

type Choice = { id: string; label: string };
export type ScopeChoice = Choice & {
  /** One short sentence on what the scope allows. */
  description?: string;
  /** Scopes with the same group are listed together under this heading. */
  group?: string;
};
export type ScopePickerProps = RootProps & {
  scopes: ScopeChoice[];
  selected: string[];
  onChange: (scopes: string[]) => void;
  disabled?: boolean;
  messages?: MessageOverrides<"ScopePicker">;
};
export function ScopePicker({
  scopes,
  selected,
  onChange,
  disabled,
  messages,
  ...host
}: ScopePickerProps) {
  const { t } = useCopy("ScopePicker", english.ScopePicker, messages);
  const id = useId();
  const all = useRef<HTMLInputElement>(null);
  const chosen = scopes.filter((s) => selected.includes(s.id)).length;
  const some = chosen > 0 && chosen < scopes.length;
  useEffect(() => {
    if (all.current) all.current.indeterminate = some;
  }, [some]);
  const groups = new Map<string, ScopeChoice[]>();
  for (const scope of scopes) {
    const group = scope.group ?? "";
    groups.set(group, [...(groups.get(group) ?? []), scope]);
  }
  return (
    <fieldset
      disabled={disabled}
      {...rootAttributes(host, "scope-picker", "nf-scopes")}
    >
      <legend className="nf-field-label">{t("label")}</legend>
      <div className="nf-scopes-box">
        {scopes.length ? (
          <div className="nf-scopes-head">
            <Checkbox
              ref={all}
              label={t("selectAll")}
              checked={chosen === scopes.length}
              onChange={() => {
                // The host can keep scopes that are not among the choices.
                const others = selected.filter(
                  (id) => !scopes.some((s) => s.id === id),
                );
                onChange(
                  chosen === scopes.length
                    ? others
                    : [...others, ...scopes.map((s) => s.id)],
                );
              }}
            />
            <LiveMessage className="nf-supporting">
              {t("selected", { count: chosen, total: scopes.length })}
            </LiveMessage>
          </div>
        ) : (
          <div className="nf-supporting">{t("empty")}</div>
        )}
        {[...groups].map(([group, choices], i) => (
          <div
            key={group}
            role={group ? "group" : undefined}
            aria-labelledby={group ? id + "-" + i : undefined}
            className="nf-scope-group"
          >
            {group && <strong id={id + "-" + i}>{group}</strong>}
            <div>
              {choices.map((scope) => (
                <Checkbox
                  key={scope.id}
                  label={scope.label}
                  hint={scope.description}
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
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

function SecretDialog({
  secret,
  onClose,
  returnFocusRef,
  owner,
  messages,
}: {
  secret: string;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** The component whose text it uses. */
  owner: "ApiKeyManager" | "SecretManager";
  messages?: MessageOverrides<"ApiKeyManager" | "SecretManager">;
}) {
  const { t } = useCopy(owner, secretDialog, messages);
  return (
    <Dialog
      title={t("valueTitle")}
      description={t("valueDescription")}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      footer={<Button onClick={onClose}>{t("dismissValue")}</Button>}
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
export type ApiKeyManagerProps = RootProps & {
  keys: ApiKeyRecord[];
  scopes: ScopeChoice[];
  environments: Choice[];
  /** Optional host restrictions. Existing required fields remain required. */
  creationPolicy?: {
    requiredScopes?: readonly string[];
    requireAllowlist?: boolean;
    maximumExpiryDays?: number;
  };
  onCreate: (input: ApiKeyDraft) => Promise<{ secret: string }>;
  onRotate: (id: string) => Promise<{ secret: string }>;
  onRevoke: (id: string) => Promise<void>;
  messages?: MessageOverrides<"ApiKeyManager">;
};
const keyHeadings = [
  "key",
  "environment",
  "scopes",
  "expiry",
  "lastUsed",
  "rotation",
  "actions",
] as const;
export function ApiKeyManager({
  keys,
  scopes,
  environments,
  creationPolicy,
  onCreate,
  onRotate,
  onRevoke,
  messages,
  ...host
}: ApiKeyManagerProps) {
  const { t } = useCopy("ApiKeyManager", english.ApiKeyManager, messages);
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
  const [error, setError] = useState<
    "" | "incomplete" | "reviewNetworks" | "invalidNetworks" | "missingAllowlist" | "expiryTooLong" | "failed"
  >("");
  const [revoked, setRevoked] = useState(false);
  const running = useRef(false);
  // The control that opened a dialog, or the table once that control is disabled.
  const origin = useRef<HTMLElement | null>(null);
  const table = useRef<HTMLDivElement>(null);
  const destroy = () => setShown("");
  const validIds = selected.filter((id) => scopes.some((s) => s.id === id));
  const key = keys.find(
    (k) => k.id === confirmation?.id && k.rotationState !== "revoked",
  );
  const revoking = confirmation?.action === "revoke";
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
        creationPolicy?.requiredScopes?.some((scope) => !validIds.includes(scope)) ||
        !Number.isFinite(expiry) ||
        expiry <= Date.now()
      ) {
        setError("incomplete");
        return;
      }
      if (
        creationPolicy?.maximumExpiryDays !== undefined &&
        !(expiry - Date.now() <= creationPolicy.maximumExpiryDays * 86400000)
      ) {
        setError("expiryTooLong");
        return;
      }
      try {
        const result = reviewNetworks(
          form.networks
            .split(/[\n,]+/)
            .map((x) => x.trim())
            .filter(Boolean),
        );
        if (creationPolicy?.requireAllowlist && !result.networks.length) {
          setError("missingAllowlist");
          return;
        }
        if (result.issues.length || result.unrestricted) {
          setError("reviewNetworks");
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
        setError("invalidNetworks");
        return;
      }
    }
    running.current = true;
    setBusy(true);
    setError("");
    setRevoked(false);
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
        setRevoked(true);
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
      setError("failed");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <div {...rootAttributes(host, "api-key-manager", "nf-box nf-stack nf-life")}>
      <div className="nf-overflow" ref={table} tabIndex={-1}>
        <table aria-label={t("label")}>
          <thead>
            <tr>
              {keyHeadings.map((key) => (
                <th scope="col" key={key}>
                  {t(key)}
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
                <td>
                  {k.expiresAt == null ? (
                    t("noExpiry")
                  ) : (
                    <Timestamp value={k.expiresAt} />
                  )}
                </td>
                <td>
                  {k.lastUsedAt == null ? (
                    t("never")
                  ) : (
                    <Timestamp value={k.lastUsedAt} />
                  )}
                </td>
                <td>{t(k.rotationState)}</td>
                <td>
                  <div className="nf-row">
                    <Button
                      disabled={k.rotationState === "revoked"}
                      onClick={(e) => {
                        origin.current = e.currentTarget;
                        setRevoked(false);
                        setConfirmation({ id: k.id, action: "rotate" });
                      }}
                    >
                      {t("rotate", { name: k.name })}
                    </Button>
                    <Button
                      disabled={k.rotationState === "revoked"}
                      onClick={(e) => {
                        origin.current = e.currentTarget;
                        setRevoked(false);
                        setConfirmation({ id: k.id, action: "revoke" });
                      }}
                    >
                      {t("revoke", { name: k.name })}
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
          title={t(revoking ? "revokeTitle" : "rotateTitle", {
            name: key.name,
          })}
          description={t(revoking ? "revokeDescription" : "rotateDescription")}
          tone={revoking ? "danger" : "primary"}
          confirmLabel={t(revoking ? "confirmRevoke" : "confirmRotate")}
          errorMessage={t("failed")}
          returnFocusRef={origin}
          onConfirm={() => execute(confirmation.action)}
          onCancel={() => setConfirmation(undefined)}
        />
      )}
      {confirmation && !key && !busy && (
        <p role="status">{t("keyUnavailable")}</p>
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
          <legend>{t("create")}</legend>
          <Field label={t("name")} required>
            <TextInput
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label={t("environment")} required>
            <Select
              value={form.environment}
              onChange={(e) =>
                setForm({ ...form, environment: e.target.value })
              }
            >
              <option value="">{t("chooseEnvironment")}</option>
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("expiryDate")} required>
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
            label={t("networks")}
            optional={!creationPolicy?.requireAllowlist}
            required={creationPolicy?.requireAllowlist}
            hint={t("networksHint")}
          >
            <TextArea
              code
              value={form.networks}
              onChange={(e) => setForm({ ...form, networks: e.target.value })}
            />
          </Field>
          <div>
            <Button type="submit" tone="primary">
              {t("submit")}
            </Button>
          </div>
        </fieldset>
      </form>
      {error && (
        <Notice role="alert" tone="danger">
          {t(error)}
        </Notice>
      )}
      {revoked && (
        <Notice role="status" tone="success">
          {t("keyRevoked")}
        </Notice>
      )}
      {shown && (
        <SecretDialog
          owner="ApiKeyManager"
          messages={messages}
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
export type SecretManagerProps = RootProps & {
  name: string;
  versions: SecretVersion[];
  onReveal?: (versionId: string) => Promise<string>;
  messages?: MessageOverrides<"SecretManager">;
};
const secretHeadings = [
  "version",
  "created",
  "expiry",
  "state",
  "rotationHealth",
  "value",
] as const;
export function SecretManager(props: SecretManagerProps) {
  return <SecretHistory key={props.name} {...props} />;
}
function SecretHistory({
  name,
  versions,
  onReveal,
  messages,
  ...host
}: SecretManagerProps) {
  const { t } = useCopy("SecretManager", english.SecretManager, messages);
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
    <div {...rootAttributes(host, "secret-manager", "nf-box nf-stack nf-life")}>
      <strong>{name}</strong>
      <div className="nf-overflow">
        <table aria-label={t("label")}>
          <thead>
            <tr>
              {secretHeadings.map((key) => (
                <th scope="col" key={key}>
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {versions.map((v) => (
              <tr key={v.id}>
                <th scope="row">{v.id}</th>
                <td>
                  <Timestamp value={v.createdAt} />
                </td>
                <td>
                  {v.expiresAt == null ? (
                    t("noExpiry")
                  ) : (
                    <Timestamp value={v.expiresAt} />
                  )}
                </td>
                <td>{t(v.active ? "active" : "previous")}</td>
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
                    {t(v.rotationHealth)}
                  </StatusIndicator>
                </td>
                <td>
                  {onReveal && (
                    <Button
                      disabled={busy || !!shown}
                      onClick={() => reveal(v.id)}
                    >
                      {t("reveal", { version: v.id })}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <p role="alert">{t("failed")}</p>}
      {visible && (
        <SecretDialog
          owner="SecretManager"
          messages={messages}
          secret={visible.value}
          onClose={() => setShown(undefined)}
        />
      )}
    </div>
  );
}
