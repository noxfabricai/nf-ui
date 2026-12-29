"use client";
import { useEffect, useState, type ReactNode } from "react";
import * as english from "./catalog.js";
import { Clock, useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import {
  Button,
  StatusIndicator,
  type StatusIndicatorProps,
} from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { JSONInspector, type JSONInspectorProps } from "./payload.js";
import { rootAttributes, type RootProps } from "./root.js";

export type TimelineEvent = {
  id: string;
  correlationId: string;
  time: number;
  label: string;
  payload: unknown;
  status?: StatusIndicatorProps["status"];
};
export type EventTimelineProps = RootProps & {
  events: TimelineEvent[];
  selected?: string;
  onSelect?: (event: TimelineEvent) => void;
  urlKey?: string;
  redact?: JSONInspectorProps["redact"];
  hidePayload?: boolean;
  groupBy?: (event: TimelineEvent) => string;
  /** Slot beside the active event. Receives no event payload. */
  eventDetail?: (eventId: string) => ReactNode;
  messages?: MessageOverrides<"EventTimeline">;
};
function useEventSelection(key: string | undefined, selected?: string) {
  const [id, setId] = useState("");
  useEffect(() => {
    if (!key) return;
    const restore = () =>
      setId(new URLSearchParams(location.search).get(key) || "");
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [key]);
  function choose(id: string) {
    if (key) {
      const url = new URL(location.href);
      if (id) url.searchParams.set(key, id);
      else url.searchParams.delete(key);
      history.pushState(history.state, "", url);
    }
    setId(id);
  }
  return [selected ?? id, choose] as const;
}
export function EventTimeline({
  events,
  selected,
  onSelect,
  urlKey,
  redact,
  hidePayload,
  groupBy,
  eventDetail,
  messages,
  ...host
}: EventTimelineProps) {
  const { t } = useCopy("EventTimeline", english.EventTimeline, messages);
  const { timeZone = "UTC" } = useLocale();
  const [id, choose] = useEventSelection(urlKey, selected);
  const ordered = [...events].sort(
    (a, b) => a.time - b.time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const groups = new Map<string, TimelineEvent[]>();
  for (const event of ordered) {
    const key = groupBy?.(event) ?? event.correlationId;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(event);
  }
  const active = ordered.find((e) => e.id === id) ?? ordered[0];
  return (
    <div {...rootAttributes(host, "event-timeline", "nf-stack nf-events")}>
      {!active && t("empty")}
      {[...groups].map(([key, items]) => (
        <div key={key}>
          <div className="nf-muted">
            <code>{key}</code> · {timeZone}
          </div>
          {items.map((e) => (
            <button
              type="button"
              key={e.id}
              aria-pressed={active.id === e.id}
              onClick={() => {
                choose(e.id);
                onSelect?.(e);
              }}
            >
              <i aria-hidden data-event-status={e.status} />
              <span>{e.label}</span>
              <Clock time={e.time} />
            </button>
          ))}
        </div>
      ))}
      {active && eventDetail?.(active.id)}
      {!hidePayload && active && (
        <JSONInspector key={active.id} value={active.payload} redact={redact} />
      )}
    </div>
  );
}

export type WebhookAttempt = {
  id: string;
  requestId: string;
  time: number;
  code: number;
  durationMs: number;
  response: unknown;
  payload: unknown;
};
export type DeliveryMessage = {
  id: string;
  subject: string;
  from: string;
  to: string;
  status: string;
  tone: StatusIndicatorProps["status"];
  headers: string;
  reason?: string;
  requestId?: string;
  suppressed?: boolean;
};
export type MessageTab = "Overview" | "Payload" | "Headers" | "Webhooks";
export type MessageInspectorProps = RootProps & {
  message: DeliveryMessage;
  events: TimelineEvent[];
  attempts: WebhookAttempt[];
  onReplay?: (messageId: string) => Promise<WebhookAttempt>;
  onSuppression?: (recipient: string) => void;
  selected?: string;
  tab?: MessageTab;
  tabs?: readonly MessageTab[];
  /** Slot after the active tab. Receives no message content. */
  tabFooter?: (tab: MessageTab) => ReactNode;
  onNavigate?: (tab: MessageTab, eventId: string) => void;
  urlKey?: string;
  redact?: JSONInspectorProps["redact"];
  messages?: MessageOverrides<"MessageInspector">;
};
const tabNames = {
  Overview: "overview",
  Headers: "headers",
  Payload: "payload",
  Webhooks: "webhooks",
} as const;
export function MessageInspector(props: MessageInspectorProps) {
  return <Delivery key={props.message.id} {...props} />;
}
function Delivery({
  message: m,
  events,
  attempts,
  onReplay,
  onSuppression,
  selected,
  tab,
  tabs = ["Overview", "Headers", "Payload", "Webhooks"],
  tabFooter,
  onNavigate,
  urlKey,
  redact,
  messages,
  ...host
}: MessageInspectorProps) {
  const { t } = useCopy("MessageInspector", english.MessageInspector, messages);
  const [id, choose] = useEventSelection(urlKey, selected);
  const [localTab, setTab] = useState<MessageTab>("Overview"),
    [confirmed, append] = useState<WebhookAttempt[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [confirm, setConfirm] = useState(false);
  const history = [
    ...attempts,
    ...confirmed.filter((a) => !attempts.some((x) => x.id === a.id)),
  ].sort((a, b) => a.time - b.time);
  const combined: TimelineEvent[] = [
    ...events,
    ...history.map((a, i): TimelineEvent => ({
      id: "webhook:" + a.id,
      correlationId: m.id,
      time: a.time,
      label: t("webhook", { number: i + 1, code: String(a.code) }),
      status: a.code >= 200 && a.code < 300 ? "success" : "danger",
      payload: a.payload,
    })),
  ];
  const active =
    combined.find((e) => e.id === id) ??
    events[events.length - 1] ??
    combined[0];
  const requested = tab ?? (id ? "Payload" : localTab);
  const visible = tabs.includes(requested) ? requested : tabs[0];
  function navigate(next: MessageTab, eventId: string) {
    if (!tabs.includes(next)) return;
    setTab(next);
    choose(urlKey && next !== "Payload" ? "" : eventId);
    onNavigate?.(next, eventId);
  }

  async function replay() {
    if (!onReplay || busy) return;
    setBusy(true);
    setError(false);
    try {
      const attempt = await onReplay(m.id);
      if (
        !attempt?.id ||
        !attempt.requestId ||
        !Number.isFinite(attempt.time) ||
        !Number.isFinite(attempt.durationMs) ||
        !Number.isFinite(attempt.code) ||
        history.some((a) => a.id === attempt.id)
      )
        throw Error();
      append((old) => [...old, attempt]);
      setConfirm(false);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const webhook = (
    <div className="nf-stack">
      <div className="nf-row">
        <strong>{t("attempts", { count: history.length })}</strong>
        {onReplay && !confirm && (
          <Button onClick={() => setConfirm(true)}>{t("replay")}</Button>
        )}
      </div>
      {confirm && (
        <div className="nf-row">
          {t("confirmTitle", { message: m.id })}{" "}
          <Button isLoading={busy} onClick={replay}>
            {t("confirm")}
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              setConfirm(false);
              setError(false);
            }}
          >
            {t("cancel")}
          </Button>
        </div>
      )}
      {error && <div role="alert">{t("replayFailed")}</div>}
      <div aria-live="polite">
        {history.map((a, i) => (
          <details key={a.id}>
            <summary>
              {t("attempt", {
                number: i + 1,
                code: String(a.code),
                duration: a.durationMs,
              })}{" "}
              · <code>{a.requestId}</code>
            </summary>
            <div className="nf-row">
              <CopyButton text={a.requestId} label={t("copyRequestId")} />
              {tabs.includes("Payload") && (
                <Button onClick={() => navigate("Payload", "webhook:" + a.id)}>
                  {t("inspectPayload")}
                </Button>
              )}
            </div>
            <JSONInspector value={a.response} redact={redact} />
          </details>
        ))}
      </div>
    </div>
  );
  return (
    <div
      {...rootAttributes(
        host,
        "message-inspector",
        "nf-box nf-observe nf-inspector",
      )}
    >
      <div className="nf-columns">
        <div className="nf-stack">
          <strong>{t("timeline")}</strong>
          <EventTimeline
            events={combined}
            selected={active?.id}
            onSelect={(e) => {
              if (tabs.includes("Payload")) navigate("Payload", e.id);
              else choose(e.id);
            }}
            hidePayload
          />
        </div>
        <div className="nf-stack">
          <div className="nf-row">
            <strong>{m.subject}</strong>
            <StatusIndicator status={m.tone}>{m.status}</StatusIndicator>
          </div>
          <div className="nf-muted">
            {t("from", { address: m.from })} · {t("to", { address: m.to })}
          </div>
          <div className="nf-row">
            {[...new Set(tabs)].map(
              (name) => (
                <Button
                  key={name}
                  aria-pressed={visible === name}
                  onClick={() => navigate(name, active?.id ?? "")}
                >
                  {t(tabNames[name])}
                </Button>
              ),
            )}
          </div>
          {visible === "Overview" ? (
            <>
              {m.reason && (
                <div className="nf-reason">
                  <strong>{t("detail")}</strong>
                  <div>{m.reason}</div>
                  {m.requestId && (
                    <div className="nf-row">
                      <code>{m.requestId}</code>
                      <CopyButton
                        text={m.requestId}
                        label={t("copyRequestId")}
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="nf-row">
                {t("recipient")} · {t(m.suppressed ? "suppressed" : "active")}
                {onSuppression && (
                  <Button onClick={() => onSuppression(m.to)}>
                    {t("manageSuppression")}
                  </Button>
                )}
              </div>
              {tabs.includes("Webhooks") && webhook}
            </>
          ) : visible === "Webhooks" ? (
            webhook
          ) : visible === "Headers" ? (
            <>
              <CopyButton text={m.headers} label={t("copyHeaders")} />
              <pre>{m.headers}</pre>
            </>
          ) : visible === "Payload" && active ? (
            <>
              <strong>{active.label}</strong>
              <JSONInspector
                key={active.id}
                value={active.payload}
                redact={redact}
              />
            </>
          ) : (
            visible === "Payload" && t("noPayload")
          )}
          {visible && tabFooter?.(visible)}
        </div>
      </div>
    </div>
  );
}
