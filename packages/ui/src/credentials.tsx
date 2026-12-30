"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import * as english from "./catalog.js";
import { CopyButton } from "./copy-button.js";
import { keepFocus } from "./focus.js";
import { IconButton } from "./icon-button.js";
import { LiveMessage } from "./live-message.js";
import { Timestamp, useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { ConfirmDialog, Dialog } from "./dialog.js";
import { Checkbox, Field, Select, TextArea, TextInput } from "./forms.js";
import { EmptyState, Notice } from "./layout.js";
import { reviewNetworks } from "./governance-models.js";
import { rootAttributes, type RootProps } from "./root.js";

export type EnvironmentChoice = { id: string; label: string };
export type ScopeChoice = {
  id: string;
  label: string;
  /** One short sentence on what the scope allows. */
  description?: string;
  /** Scopes with the same group are listed together under this heading. */
  group?: string;
};
export type ScopePickerProps = RootProps & {
  scopes: ScopeChoice[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  messages?: MessageOverrides<"ScopePicker">;
};
export function ScopePicker({
  scopes,
  value: selected,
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
  messages,
}: {
  secret: string;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
  messages?: MessageOverrides<"ApiKeyManager">;
}) {
  const { t } = useCopy("ApiKeyManager", english.ApiKeyManager, messages);
  return (
    <Dialog
      title={t("valueTitle")}
      description={t("valueDescription")}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      footer={<Button onClick={onClose}>{t("dismissValue")}</Button>}
    >
      <div className="nf-secret-line">
        <code className="nf-secret">{secret}</code>
        <CopyButton text={secret} label={t("copyValue")} />
      </div>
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
  environments: EnvironmentChoice[];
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
type KeyField = "name" | "environment" | "expiresAt" | "scopes" | "networks";
const rotation = {
  current: "success",
  due: "warning",
  revoked: "neutral",
} as const;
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
  const [creating, setCreating] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<KeyField, string>>>({});
  const [failed, setFailed] = useState(false);
  const formId = useId();
  const formNode = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!Object.keys(errors).length) return;
    const field = formNode.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"], [data-invalid] input',
    );
    field?.focus();
    // The focus alone can leave the label out of view.
    field?.closest(".nf-field")?.scrollIntoView({ block: "nearest" });
  }, [errors]);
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
  /** The input for the host, or null when a field has to be corrected. */
  function readDraft(): ApiKeyDraft | null {
    const found: typeof errors = {};
    if (!form.name.trim()) found.name = t("nameMissing");
    if (!environments.some((e) => e.id === form.environment))
      found.environment = t("environmentMissing");
    const expiry = Date.parse(form.expiresAt + "T23:59:59Z");
    if (!Number.isFinite(expiry) || expiry <= Date.now())
      found.expiresAt = t("expiryMissing");
    else if (
      creationPolicy?.maximumExpiryDays !== undefined &&
      !(expiry - Date.now() <= creationPolicy.maximumExpiryDays * 86400000)
    )
      found.expiresAt = t("expiryTooLong");
    const missing = creationPolicy?.requiredScopes?.filter(
      (scope) => !validIds.includes(scope),
    );
    if (missing?.length)
      found.scopes = t("requiredScopes", {
        scopes: missing
          .map((id) => scopes.find((s) => s.id === id)?.label ?? id)
          .join(", "),
      });
    else if (!validIds.length) found.scopes = t("scopesMissing");
    let allowlist: string[] = [];
    try {
      const result = reviewNetworks(
        form.networks
          .split(/[\n,]+/)
          .map((x) => x.trim())
          .filter(Boolean),
      );
      allowlist = result.networks;
      if (creationPolicy?.requireAllowlist && !allowlist.length)
        found.networks = t("missingAllowlist");
      else if (result.issues.length || result.unrestricted)
        found.networks = t("reviewNetworks");
    } catch {
      found.networks = t("invalidNetworks");
    }
    setErrors(found);
    if (Object.keys(found).length) return null;
    return {
      name: form.name.trim(),
      environment: form.environment,
      expiresAt: new Date(expiry).toISOString(),
      scopes: validIds,
      allowlist,
    };
  }
  async function execute(mode: "create" | "rotate" | "revoke") {
    if (running.current || shown) return;
    if (mode !== "create" && !key) return;
    const draft = mode === "create" ? readDraft() : null;
    if (mode === "create" && !draft) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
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
          setCreating(false);
        }
        setShown(result.secret);
      }
      setConfirmation(undefined);
    } catch (reason) {
      // The confirmation dialog shows its own message.
      if (mode !== "create") throw reason;
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  /** A field that people correct no longer shows its error. */
  function edit(field: KeyField, apply: () => void) {
    apply();
    if (errors[field] === undefined) return;
    const { [field]: _, ...rest } = errors;
    setErrors(rest);
  }
  return (
    <div
      {...rootAttributes(host, "api-key-manager", "nf-box nf-life nf-keyring")}
    >
      <div className="nf-editor-head">
        <strong>{t("label")}</strong>
        <Button
          tone="primary"
          onClick={(e) => {
            origin.current = e.currentTarget;
            setRevoked(false);
            setFailed(false);
            setErrors({});
            setCreating(true);
          }}
        >
          {t("create")}
        </Button>
      </div>
      <div className="nf-overflow" ref={table} tabIndex={-1}>
        <table aria-label={t("label")} className="nf-row-actions">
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
                  {k.name} <code className="nf-key-prefix">{k.prefix}</code>
                </th>
                <td>{k.environment}</td>
                <td className="nf-wrap">{k.scopes.join(", ")}</td>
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
                <td>
                  <StatusIndicator status={rotation[k.rotationState]}>
                    {t(k.rotationState)}
                  </StatusIndicator>
                </td>
                <td>
                  <div className="nf-tools">
                    <Button
                      size="small"
                      aria-label={t("rotate", { name: k.name })}
                      disabled={k.rotationState === "revoked"}
                      onClick={(e) => {
                        origin.current = e.currentTarget;
                        setRevoked(false);
                        setConfirmation({ id: k.id, action: "rotate" });
                      }}
                    >
                      {t("rotateAction")}
                    </Button>
                    <Button
                      size="small"
                      data-destructive
                      aria-label={t("revoke", { name: k.name })}
                      disabled={k.rotationState === "revoked"}
                      onClick={(e) => {
                        origin.current = e.currentTarget;
                        setRevoked(false);
                        setConfirmation({ id: k.id, action: "revoke" });
                      }}
                    >
                      {t("revokeAction")}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!keys.length && (
          <EmptyState title={t("empty")} description={t("emptyHint")} />
        )}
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
      {creating && (
        <Dialog
          title={t("create")}
          isBusy={busy}
          onClose={() => setCreating(false)}
          returnFocusRef={origin}
          footer={
            <>
              <Button disabled={busy} onClick={() => setCreating(false)}>
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                form={formId}
                tone="primary"
                isLoading={busy}
              >
                {t("submit")}
              </Button>
            </>
          }
        >
          <form
            id={formId}
            ref={formNode}
            noValidate
            className="nf-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void execute("create");
            }}
          >
            <Field label={t("name")} required error={errors.name}>
              <TextInput
                autoComplete="off"
                disabled={busy}
                value={form.name}
                onChange={(e) =>
                  edit("name", () => setForm({ ...form, name: e.target.value }))
                }
              />
            </Field>
            <Field label={t("environment")} required error={errors.environment}>
              <Select
                disabled={busy}
                value={form.environment}
                onChange={(e) =>
                  edit("environment", () =>
                    setForm({ ...form, environment: e.target.value }),
                  )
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
            <Field label={t("expiryDate")} required error={errors.expiresAt}>
              <TextInput
                type="date"
                disabled={busy}
                value={form.expiresAt}
                onChange={(e) =>
                  edit("expiresAt", () =>
                    setForm({ ...form, expiresAt: e.target.value }),
                  )
                }
              />
            </Field>
            <div
              className="nf-field"
              data-invalid={errors.scopes ? "" : undefined}
            >
              <ScopePicker
                scopes={scopes}
                value={validIds}
                disabled={busy}
                aria-describedby={errors.scopes && formId + "-scopes"}
                onChange={(next) => edit("scopes", () => setSelected(next))}
              />
              {errors.scopes && (
                <div
                  className="nf-field-error"
                  id={formId + "-scopes"}
                  role="alert"
                >
                  {errors.scopes}
                </div>
              )}
            </div>
            <Field
              label={t("networks")}
              optional={!creationPolicy?.requireAllowlist}
              required={creationPolicy?.requireAllowlist}
              hint={t("networksHint")}
              error={errors.networks}
            >
              <TextArea
                code
                disabled={busy}
                value={form.networks}
                onChange={(e) =>
                  edit("networks", () =>
                    setForm({ ...form, networks: e.target.value }),
                  )
                }
              />
            </Field>
          </form>
          {failed && (
            <Notice role="alert" tone="danger">
              {t("failed")}
            </Notice>
          )}
        </Dialog>
      )}
      {revoked && (
        <Notice role="status" tone="success">
          {t("keyRevoked")}
        </Notice>
      )}
      {shown && (
        <SecretDialog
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
  /** The version in use now. */
  current: boolean;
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
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(false);
  const running = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const reveals = useRef(new Map<string, HTMLButtonElement | null>());
  const visible =
    shown && versions.some((v) => v.id === shown.version) ? shown : undefined;
  useEffect(() => {
    if (shown && !visible) setShown(undefined);
  }, [shown, visible]);
  async function reveal(version: string) {
    if (!onReveal || running.current) return;
    running.current = true;
    setBusy(version);
    setError(false);
    // One value at a time is on the page.
    setShown(undefined);
    try {
      const value = await onReveal(version);
      if (typeof value !== "string" || !value) throw Error();
      setShown({ version, value });
    } catch {
      setError(true);
    } finally {
      running.current = false;
      setBusy("");
    }
  }
  const hide = (version: string) =>
    keepFocus(
      root.current,
      async () => setShown(undefined),
      () => reveals.current.get(version),
    );
  return (
    <div
      {...rootAttributes(host, "secret-manager", "nf-box nf-life nf-keyring")}
      ref={root}
    >
      <strong>{name}</strong>
      <div className="nf-overflow">
        <table aria-label={t("label")} className="nf-row-actions">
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
                <td>{t(v.current ? "active" : "previous")}</td>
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
                  {visible?.version === v.id ? (
                    <div
                      role="group"
                      aria-label={t("valueTitle")}
                      className="nf-secret-line"
                      onKeyDown={(e) => {
                        if (e.key !== "Escape") return;
                        // Escape hides the value, and not a dialog around it.
                        e.preventDefault();
                        e.stopPropagation();
                        void hide(v.id);
                      }}
                    >
                      <code className="nf-secret">{visible.value}</code>
                      <CopyButton
                        iconOnly
                        size="small"
                        text={visible.value}
                        label={t("copyValue")}
                      />
                      <IconButton
                        icon="hide"
                        tip={t("dismissValue")}
                        label={t("dismissValue")}
                        data-hide
                        onClick={() => hide(v.id)}
                      />
                    </div>
                  ) : (
                    <div className="nf-secret-line">
                      <span aria-hidden="true" className="nf-secret-mask">
                        ••••••••
                      </span>
                      <span className="nf-visually-hidden">{t("hidden")}</span>
                      {onReveal && (
                        <Button
                          size="small"
                          ref={(node) => {
                            reveals.current.set(v.id, node);
                          }}
                          aria-label={t("reveal", { version: v.id })}
                          isLoading={busy === v.id}
                          disabled={!!busy}
                          onClick={() =>
                            keepFocus(
                              root.current,
                              () => reveal(v.id),
                              () =>
                                root.current?.querySelector<HTMLElement>(
                                  "[data-hide]",
                                ) ?? reveals.current.get(v.id),
                            )
                          }
                        >
                          {t("revealAction")}
                        </Button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!versions.length && <EmptyState title={t("empty")} />}
      </div>
      <LiveMessage className="nf-supporting">
        {visible && t("valueDescription")}
      </LiveMessage>
      {error && (
        <Notice role="alert" tone="danger">
          {t("failed")}
        </Notice>
      )}
    </div>
  );
}
