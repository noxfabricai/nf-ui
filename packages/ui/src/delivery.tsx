"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as english from "./catalog.js";
import { keepFocus } from "./focus.js";
import { Notice } from "./layout.js";
import { Clock, useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import {
  Button,
  StatusIndicator,
  type StatusIndicatorProps,
} from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { JSONInspector, type JSONInspectorProps } from "./payload.js";
import { Tabs } from "./tabs.js";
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
      {!active && <p className="nf-blank">{t("empty")}</p>}
      {[...groups].map(([key, items]) => (
        <div key={key} role="group" aria-label={key}>
          <div className="nf-event-group">
            {groupBy ? <strong>{key}</strong> : <code>{key}</code>}
            <span className="nf-muted">
              {t("count", { count: items.length })} · {timeZone}
            </span>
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
        <div className="nf-event-payload nf-flat">
          <strong>{active.label}</strong>
          <JSONInspector
            key={active.id}
            value={active.payload}
            redact={redact}
          />
        </div>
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
const statusOf = ({ code }: WebhookAttempt) =>
  code >= 200 && code < 300 ? "success" : "danger";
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
  const root = useRef<HTMLDivElement>(null),
    replayButton = useRef<HTMLButtonElement>(null),
    confirmButton = useRef<HTMLButtonElement>(null);
  // The tab in use, and the selections that it was chosen for.
  const [picked, pick] = useState<{ tab: MessageTab; ids: string[] }>({
      tab: "Overview",
      ids: [],
    }),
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
      status: statusOf(a),
      payload: a.payload,
    })),
  ];
  const active =
    combined.find((e) => e.id === id) ??
    events[events.length - 1] ??
    combined[0];
  // Another selection, from a link or the host, opens its payload.
  const opened =
    id && !picked.ids.includes(id) && tabs.includes("Payload")
      ? "Payload"
      : picked.tab;
  const requested = tab ?? opened;
  const visible = tabs.includes(requested) ? requested : tabs[0];
  function navigate(next: MessageTab, eventId: string) {
    if (!tabs.includes(next)) return;
    const kept = urlKey && next !== "Payload" ? "" : eventId;
    pick({
      tab: next,
      ids: selected === undefined ? [kept] : [selected, eventId],
    });
    choose(kept);
    onNavigate?.(next, eventId);
  }
  /** Keeps the focus when the button in use is disabled or removed. */
  const act = (
    work: () => unknown,
    next: () => HTMLElement | null | undefined,
  ) =>
    keepFocus(
      root.current,
      async () => {
        await work();
      },
      next,
    );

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
          <Button
            ref={replayButton}
            onClick={() =>
              act(
                () => setConfirm(true),
                () => confirmButton.current,
              )
            }
          >
            {t("replay")}
          </Button>
        )}
      </div>
      {confirm && (
        <Notice
          tone="warning"
          actions={
            <>
              <Button
                disabled={busy}
                onClick={() =>
                  act(
                    () => {
                      setConfirm(false);
                      setError(false);
                    },
                    () => replayButton.current,
                  )
                }
              >
                {t("cancel")}
              </Button>
              <Button
                ref={confirmButton}
                tone="primary"
                isLoading={busy}
                onClick={() =>
                  act(replay, () => confirmButton.current ?? replayButton.current)
                }
              >
                {t("confirm")}
              </Button>
            </>
          }
        >
          {t("confirmTitle", { message: m.id })}
        </Notice>
      )}
      {error && (
        <Notice tone="danger" role="alert">
          {t("replayFailed")}
        </Notice>
      )}
      <div aria-live="polite" className="nf-attempts">
        {history.map((a, i) => (
          <details key={a.id}>
            <summary>
              <i aria-hidden data-event-status={statusOf(a)} />
              <span>
                {t("attempt", {
                  number: i + 1,
                  code: String(a.code),
                  duration: a.durationMs,
                })}{" "}
                · <code>{a.requestId}</code>
              </span>
            </summary>
            <div className="nf-stack nf-flat">
              <div className="nf-row">
                <CopyButton text={a.requestId} label={t("copyRequestId")} />
                {tabs.includes("Payload") && (
                  <Button
                    onClick={() =>
                      act(
                        () => navigate("Payload", "webhook:" + a.id),
                        () =>
                          root.current?.querySelector<HTMLElement>(
                            '[role="tab"][aria-selected="true"]',
                          ),
                      )
                    }
                  >
                    {t("inspectPayload")}
                  </Button>
                )}
              </div>
              <JSONInspector value={a.response} redact={redact} />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
  const content = () => {
    switch (visible) {
      case "Overview":
        return (
          <>
            {m.reason && (
              <div className="nf-reason">
                <strong>{t("detail")}</strong>
                <div>{m.reason}</div>
                {m.requestId && (
                  <div className="nf-row">
                    <code>{m.requestId}</code>
                    <CopyButton
                      size="small"
                      iconOnly
                      text={m.requestId}
                      label={t("copyRequestId")}
                    />
                  </div>
                )}
              </div>
            )}
            <div className="nf-bar">
              <strong>{t("recipient")}</strong>
              <StatusIndicator
                className="nf-spacer"
                size="small"
                status={m.suppressed ? "warning" : "success"}
              >
                {t(m.suppressed ? "suppressed" : "active")}
              </StatusIndicator>
              {onSuppression && (
                <Button onClick={() => onSuppression(m.to)}>
                  {t("manageSuppression")}
                </Button>
              )}
            </div>
            {tabs.includes("Webhooks") && webhook}
          </>
        );
      case "Webhooks":
        return webhook;
      case "Headers":
        return (
          <>
            <div className="nf-row">
              <strong>{t("headers")}</strong>
              <CopyButton text={m.headers} label={t("copyHeaders")} />
            </div>
            <pre>{m.headers}</pre>
          </>
        );
      case "Payload":
        return active ? (
          <>
            <strong>{active.label}</strong>
            <JSONInspector
              key={active.id}
              value={active.payload}
              redact={redact}
            />
          </>
        ) : (
          <p className="nf-blank">{t("noPayload")}</p>
        );
    }
  };
  return (
    <div
      {...rootAttributes(
        host,
        "message-inspector",
        "nf-box nf-observe nf-inspector",
      )}
      ref={root}
    >
      <div className="nf-columns">
        <div className="nf-stack">
          <div className="nf-inspector-title">
            <strong>{t("timeline")}</strong>
          </div>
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
          <div className="nf-inspector-title">
            <strong>{m.subject}</strong>
            <StatusIndicator status={m.tone}>{m.status}</StatusIndicator>
          </div>
          <div className="nf-muted">
            {t("from", { address: m.from })} · {t("to", { address: m.to })}
          </div>
          {visible && (
            <Tabs
              label={t("views")}
              value={visible}
              onChange={(name) =>
                navigate(name as MessageTab, active?.id ?? "")
              }
              items={[...new Set(tabs)].map((name) => ({
                id: name,
                label: t(tabNames[name]),
                content: name === visible && (
                  <div className="nf-stack nf-flat">
                    {content()}
                    {tabFooter?.(name)}
                  </div>
                ),
              }))}
            />
          )}
        </div>
      </div>
    </div>
  );
}
