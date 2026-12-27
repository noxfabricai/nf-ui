"use client";
import { useEffect, useState } from "react";
import {
  Button,
  StatusIndicator,
  type StatusIndicatorProps,
} from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { JSONInspector, type JSONInspectorProps } from "./payload.js";

export type TimelineEvent = {
  id: string;
  correlationId: string;
  time: number;
  label: string;
  payload: unknown;
  status?: StatusIndicatorProps["status"];
};
export type EventTimelineProps = {
  events: TimelineEvent[];
  selected?: string;
  onSelect?: (event: TimelineEvent) => void;
  urlKey?: string;
  redact?: JSONInspectorProps["redact"];
  hidePayload?: boolean;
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
}: EventTimelineProps) {
  const [id, choose] = useEventSelection(urlKey, selected);
  const ordered = [...events].sort(
    (a, b) => a.time - b.time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const groups = new Map<string, TimelineEvent[]>();
  for (const event of ordered) {
    if (!groups.has(event.correlationId)) groups.set(event.correlationId, []);
    groups.get(event.correlationId)!.push(event);
  }
  const active = ordered.find((e) => e.id === id) ?? ordered[0];
  return (
    <div className="nf-stack nf-events">
      {!active && "No events"}
      {[...groups].map(([key, items]) => (
        <div key={key}>
          <div className="nf-muted">
            <code>{key}</code> · UTC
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
              <i
                aria-hidden
                style={{ background: "var(--nf-" + (e.status || "sub") + ")" }}
              />
              <span>{e.label}</span>
              <time title={new Date(e.time).toISOString()}>
                {new Date(e.time).toISOString().slice(11, 19)}
              </time>
            </button>
          ))}
        </div>
      ))}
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
export type MessageInspectorProps = {
  message: DeliveryMessage;
  events: TimelineEvent[];
  attempts: WebhookAttempt[];
  onReplay?: (messageId: string) => Promise<WebhookAttempt>;
  onSuppression?: (recipient: string) => void;
  selected?: string;
  tab?: MessageTab;
  onNavigate?: (tab: MessageTab, eventId: string) => void;
  urlKey?: string;
  redact?: JSONInspectorProps["redact"];
};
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
  onNavigate,
  urlKey,
  redact,
}: MessageInspectorProps) {
  const [id, choose] = useEventSelection(urlKey, selected);
  const [localTab, setTab] = useState<MessageTab>("Overview"),
    [confirmed, append] = useState<WebhookAttempt[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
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
      label: "Webhook #" + (i + 1) + " · " + a.code,
      status: a.code >= 200 && a.code < 300 ? "success" : "danger",
      payload: a.payload,
    })),
  ];
  const active =
    combined.find((e) => e.id === id) ??
    events[events.length - 1] ??
    combined[0];
  const visible = tab ?? (id ? "Payload" : localTab);
  function navigate(next: MessageTab, eventId: string) {
    setTab(next);
    choose(urlKey && next !== "Payload" ? "" : eventId);
    onNavigate?.(next, eventId);
  }

  async function replay() {
    if (!onReplay || busy) return;
    setBusy(true);
    setError("");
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
      setError(
        "Replay was not confirmed. Check delivery status before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  const webhook = (
    <div className="nf-stack">
      <div className="nf-row">
        <strong>Webhook attempts ({history.length})</strong>
        {onReplay && !confirm && (
          <Button onClick={() => setConfirm(true)}>Replay webhook</Button>
        )}
      </div>
      {confirm && (
        <div className="nf-row">
          Replay webhook for {m.id}?{" "}
          <Button isLoading={busy} onClick={replay}>
            Confirm replay
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              setConfirm(false);
              setError("");
            }}
          >
            Cancel
          </Button>
        </div>
      )}
      {error && <div role="alert">{error}</div>}
      <div aria-live="polite">
        {history.map((a, i) => (
          <details key={a.id}>
            <summary>
              #{i + 1} · HTTP {a.code} · {a.durationMs} ms ·{" "}
              <code>{a.requestId}</code>
            </summary>
            <div className="nf-row">
              <CopyButton text={a.requestId} label="Copy request ID" />
              <Button onClick={() => navigate("Payload", "webhook:" + a.id)}>
                Inspect payload
              </Button>
            </div>
            <JSONInspector value={a.response} redact={redact} />
          </details>
        ))}
      </div>
    </div>
  );
  return (
    <div className="nf-box nf-observe nf-inspector">
      <div className="nf-columns">
        <div className="nf-stack">
          <strong>Event timeline</strong>
          <EventTimeline
            events={combined}
            selected={active?.id}
            onSelect={(e) => navigate("Payload", e.id)}
            hidePayload
          />
        </div>
        <div className="nf-stack">
          <div className="nf-row">
            <strong>{m.subject}</strong>
            <StatusIndicator status={m.tone}>{m.status}</StatusIndicator>
          </div>
          <div className="nf-muted">
            From {m.from} · To {m.to}
          </div>
          <div className="nf-row">
            {(["Overview", "Headers", "Payload", "Webhooks"] as const).map(
              (t) => (
                <Button
                  key={t}
                  aria-pressed={visible === t}
                  onClick={() => navigate(t, active?.id ?? "")}
                >
                  {t}
                </Button>
              ),
            )}
          </div>
          {visible === "Overview" ? (
            <>
              {m.reason && (
                <div className="nf-reason">
                  <strong>Delivery detail</strong>
                  <div>{m.reason}</div>
                  {m.requestId && (
                    <div className="nf-row">
                      <code>{m.requestId}</code>
                      <CopyButton text={m.requestId} label="Copy request ID" />
                    </div>
                  )}
                </div>
              )}
              <div className="nf-row">
                Recipient · {m.suppressed ? "Suppressed" : "Active"}
                {onSuppression && (
                  <Button onClick={() => onSuppression(m.to)}>
                    Manage suppression
                  </Button>
                )}
              </div>
              {webhook}
            </>
          ) : visible === "Webhooks" ? (
            webhook
          ) : visible === "Headers" ? (
            <>
              <CopyButton text={m.headers} label="Copy headers" />
              <pre>{m.headers}</pre>
            </>
          ) : active ? (
            <>
              <strong>{active.label}</strong>
              <JSONInspector
                key={active.id}
                value={active.payload}
                redact={redact}
              />
            </>
          ) : (
            "No payload"
          )}
        </div>
      </div>
    </div>
  );
}
