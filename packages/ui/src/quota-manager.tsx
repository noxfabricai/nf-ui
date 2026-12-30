"use client";

import { useRef, useState, type FormEvent } from "react";
import * as english from "./catalog.js";
import { keepFocus } from "./focus.js";
import { Field, Select, TextInput } from "./forms.js";
import { EmptyState, Notice, Panel } from "./layout.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { UsageMeter } from "./usage.js";
import { formatValue } from "./value-format.js";

export type QuotaScope = {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
  adjustable: boolean;
  maximum?: number;
};

export type QuotaIncrease = {
  id: string;
  scopeId: string;
  desiredLimit: number;
  status: "pending" | "approved" | "rejected";
  note?: string;
};

export type QuotaManagerProps = RootProps & {
  scopes: readonly QuotaScope[];
  requests: readonly QuotaIncrease[];
  /** The host authorizes and submits the increase, then refreshes requests. */
  onRequest?: (request: { scopeId: string; desiredLimit: number }) => Promise<void>;
  messages?: MessageOverrides<"QuotaManager">;
};

const tones = { pending: "info", approved: "success", rejected: "danger" } as const;

export function QuotaManager({ scopes, requests, onRequest, messages, ...host }: QuotaManagerProps) {
  const { t, locale } = useCopy("QuotaManager", english.QuotaManager, messages);
  const [selected, setSelected] = useState("");
  const scope = scopes.find(({ id }) => id === selected) ?? scopes[0];
  const scoped = requests.filter(({ scopeId }) => scopeId === scope?.id);

  return (
    <Panel {...rootAttributes(host, "panel")} title={t("title")}>
      {scope ? (
        <div className="nf-stack">
          <Field label={t("scope")}>
            <Select value={scope.id} onChange={(event) => setSelected(event.target.value)}>
              {scopes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </Select>
          </Field>
          <UsageMeter label={scope.label} used={scope.used} limit={scope.limit} unit={scope.unit} />
          {scope.adjustable && onRequest ? (
            <RequestForm key={scope.id} scope={scope} onRequest={onRequest} messages={messages} />
          ) : (
            <Notice>{t("fixed")}</Notice>
          )}
          <Panel title={t("history")} headingLevel={3}>
            {scoped.length ? (
              <ul className="nf-requests">
                {scoped.map((request) => (
                  <li key={request.id}>
                    <StatusIndicator status={tones[request.status]}>{t(request.status)}</StatusIndicator>
                    <span>{t("requested", { value: formatValue(request.desiredLimit, undefined, locale ?? "en-US") })}</span>
                    {request.note && <p>{request.note}</p>}
                  </li>
                ))}
              </ul>
            ) : <Notice>{t("noRequests")}</Notice>}
          </Panel>
        </div>
      ) : <EmptyState title={t("empty")} />}
    </Panel>
  );
}

function RequestForm({ scope, onRequest, messages }: {
  scope: QuotaScope;
  onRequest: NonNullable<QuotaManagerProps["onRequest"]>;
  messages?: QuotaManagerProps["messages"];
}) {
  const { t } = useCopy("QuotaManager", english.QuotaManager, messages);
  const [desired, setDesired] = useState("");
  const [feedback, setFeedback] = useState<"invalid" | "pending" | "failed" | "sent">();
  const submitting = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const focused = document.activeElement;
    const amount = Number(desired);
    if (
      !desired.trim() || !Number.isSafeInteger(amount) ||
      amount <= scope.limit || (scope.maximum !== undefined && amount > scope.maximum)
    ) {
      setFeedback("invalid");
      requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    submitting.current = true;
    setFeedback("pending");
    await keepFocus(
      form,
      async () => {
        try {
          await onRequest({ scopeId: scope.id, desiredLimit: amount });
          setDesired("");
          setFeedback("sent");
        } catch {
          setFeedback("failed");
        } finally {
          submitting.current = false;
        }
      },
      () => focused as HTMLElement | null,
    );
  }
  return (
    <form className="nf-stack" noValidate onSubmit={submit}>
      <Field label={t("desired")} error={feedback === "invalid" ? t("invalid") : undefined}>
        <TextInput
          type="number"
          step={1}
          min={Math.floor(scope.limit) + 1}
          max={scope.maximum}
          value={desired}
          required
          disabled={feedback === "pending"}
          onChange={(event) => {
            setDesired(event.target.value);
            setFeedback(undefined);
          }}
        />
      </Field>
      {feedback === "failed" && <Notice tone="danger" role="alert">{t("failed")}</Notice>}
      {feedback === "sent" && <Notice tone="success" role="status">{t("sent")}</Notice>}
      <div className="nf-panel-foot">
        <Button type="submit" tone="primary" isLoading={feedback === "pending"}>{t("request")}</Button>
      </div>
    </form>
  );
}
