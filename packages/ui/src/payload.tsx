"use client";
import { memo, useCallback, useMemo, useState, useRef, useEffect } from "react";
import * as english from "./catalog.js";
import { LiveMessage } from "./live-message.js";
import { Clock, useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button } from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { rootAttributes, type RootProps } from "./root.js";
type Redactor = (value: unknown) => unknown;
export type JSONInspectorProps = RootProps & {
  value: unknown;
  parseText?: boolean;
  redact?: Redactor;
  maxBytes?: number;
  messages?: MessageOverrides<"JSONInspector">;
};
type Entry = {
  path: string;
  label: string;
  value: unknown;
  branch: boolean;
  parents: string[];
};
function prepare({
  value,
  parseText,
  redact,
  maxBytes = 262144,
}: JSONInspectorProps):
  | "tooManyBytes"
  | "formattedTooLarge"
  | "tooDeep"
  | "unreadable"
  | { entries: Entry[]; text: string } {
  try {
    const limit = Math.max(1, Math.min(2097152, maxBytes));
    const source = parseText ? String(value) : JSON.stringify(value);
    if (
      source.length > limit ||
      new TextEncoder().encode(source).length > limit
    )
      return "tooManyBytes";
    const raw: unknown = JSON.parse(source);
    const sanitized = redact ? redact(raw) : raw;
    const text = JSON.stringify(sanitized, null, 2);
    if (new TextEncoder().encode(text).length > limit * 4)
      return "formattedTooLarge";
    const entries: Entry[] = [];
    function visit(
      item: unknown,
      path: string,
      label: string,
      parents: string[],
    ) {
      if (entries.length >= 5000 || parents.length > 64) throw RangeError();
      const branch = item !== null && typeof item === "object";
      entries.push({ path, label, value: item, branch, parents });
      if (branch)
        for (const [k, v] of Object.entries(item as object)) {
          const next = Array.isArray(item)
            ? "[" + k + "]"
            : "[" + JSON.stringify(k) + "]";
          visit(v, path + next, next, [...parents, path]);
        }
    }
    visit(JSON.parse(text), "$", "$", []);
    return { entries, text };
  } catch (e) {
    return e instanceof RangeError ? "tooDeep" : "unreadable";
  }
}
export function JSONInspector({
  value,
  parseText,
  redact,
  maxBytes,
  messages,
  ...host
}: JSONInspectorProps) {
  const { t, number } = useCopy(
    "JSONInspector",
    english.JSONInspector,
    messages,
  );
  const prepared = useMemo(
    () => prepare({ value, parseText, redact, maxBytes }),
    [value, parseText, redact, maxBytes],
  );
  const [query, setQuery] = useState(""),
    [index, setIndex] = useState(0),
    [open, setOpen] = useState(["$"]),
    [selected, setSelected] = useState("$");
  const chosen = useRef<HTMLButtonElement>(null);
  const entries = typeof prepared === "string" ? [] : prepared.entries;
  const matches = query
    ? entries.filter((e) =>
        (e.label + " " + (e.branch ? "" : JSON.stringify(e.value)))
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
    : [];
  const hit = matches[index % matches.length];
  const active = hit || entries.find((e) => e.path === selected) || entries[0];
  useEffect(() => {
    if (hit) chosen.current?.scrollIntoView({ block: "nearest" });
  }, [hit?.path, query]);
  if (typeof prepared === "string")
    return (
      <div {...rootAttributes(host, "json-inspector")} role="alert">
        {t(prepared)}
      </div>
    );
  function download() {
    if (typeof prepared === "string") return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([prepared.text], { type: "application/json" }),
    );
    link.download = "payload.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div
      {...rootAttributes(host, "json-inspector", "nf-box nf-stack nf-observe")}
    >
      <div className="nf-row">
        <input
          type="search"
          aria-label={t("search")}
          placeholder={t("placeholder")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
        />
        {query && (
          <>
            <output>
              {hit
                ? t("matchOf", {
                    position: (index % matches.length) + 1,
                    count: matches.length,
                  })
                : t("noMatches")}
            </output>
            <Button
              disabled={!hit}
              onClick={() =>
                setIndex((index + matches.length - 1) % matches.length)
              }
            >
              {t("previous")}
            </Button>
            <Button
              disabled={!hit}
              onClick={() => setIndex((index + 1) % matches.length)}
            >
              {t("next")}
            </Button>
          </>
        )}
        <Button onClick={download}>{t("download")}</Button>
      </div>
      <div className="nf-json">
        {entries.map((e) => {
          if (
            !e.parents.every(
              (p) => open.includes(p) || hit?.parents.includes(p),
            )
          )
            return null;
          const expanded =
            open.includes(e.path) || !!hit?.parents.includes(e.path);
          const activeRow = active.path === e.path;
          return (
            <button
              key={e.path}
              type="button"
              ref={activeRow ? chosen : null}
              style={{ paddingInlineStart: 8 + 14 * e.parents.length }}
              aria-expanded={e.branch ? expanded : undefined}
              aria-pressed={activeRow}
              onClick={() => {
                setSelected(e.path);
                if (hit) {
                  setQuery("");
                  setOpen(Array.from(new Set([...open, ...hit.parents])));
                }
                if (e.branch)
                  setOpen((prev) =>
                    expanded
                      ? prev.filter((p) => p !== e.path)
                      : [...prev, e.path],
                  );
              }}
            >
              <code>
                {e.branch ? (expanded ? "▾ " : "▸ ") : ""}
                {e.label}{" "}
                {e.branch
                  ? t(Array.isArray(e.value) ? "array" : "object") +
                    " · " +
                    number(Object.keys(e.value as object).length)
                  : ": " + JSON.stringify(e.value)}
              </code>
            </button>
          );
        })}
      </div>
      <div className="nf-row">
        <code>{active.path}</code>
        <CopyButton text={active.path} label={t("copyPath")} />
        <CopyButton
          text={JSON.stringify(active.value, null, 2)}
          label={t("copyValue")}
        />
      </div>
    </div>
  );
}

export type LogEntry = {
  id: string;
  time: number;
  level: string;
  message: string;
  data?: unknown;
};
export type LogSink = {
  append: (batch: LogEntry[]) => void;
  disconnected: () => void;
  dropped: (count: number) => void;
};
export type LiveLogViewerProps = RootProps & {
  subscribe: (sink: LogSink) => () => void;
  capacity?: number;
  redact?: Redactor;
  messages?: MessageOverrides<"LiveLogViewer">;
};
function highlight(text: string, query: string) {
  if (!query) return text;
  const parts = [],
    lower = text.toLowerCase(),
    needle = query.toLowerCase();
  let start = 0,
    pos = lower.indexOf(needle);
  while (pos !== -1) {
    parts.push(
      text.slice(start, pos),
      <mark key={pos}>{text.slice(pos, pos + query.length)}</mark>,
    );
    start = pos + query.length;
    pos = lower.indexOf(needle, start);
  }
  return (
    <>
      {parts}
      {text.slice(start)}
    </>
  );
}
/** Memoized, so that a batch renders the new records and not the whole log. */
const LogRow = /* @__PURE__ */ memo(function LogRow({
  row,
  query,
  open,
  onToggle,
  redact,
}: {
  row: LogEntry;
  query: string;
  open: boolean;
  onToggle: (id: string) => void;
  redact?: Redactor;
}) {
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onToggle(row.id)}
      >
        <Clock time={row.time} milliseconds />{" "}
        <b>{highlight(row.level, query)}</b> {highlight(row.message, query)}
      </button>
      {open && (
        <JSONInspector
          value={row.data ?? { message: row.message }}
          redact={redact}
        />
      )}
    </div>
  );
});
export function LiveLogViewer({
  subscribe,
  capacity = 500,
  redact,
  messages,
  ...host
}: LiveLogViewerProps) {
  const { t } = useCopy("LiveLogViewer", english.LiveLogViewer, messages);
  const [rows, setRows] = useState<LogEntry[]>([]),
    [query, setQuery] = useState(""),
    [paused, setPaused] = useState(false),
    [error, setError] = useState(false),
    [attempt, reconnect] = useState(0),
    [lost, setLost] = useState(0),
    // Paused by reading and not with the button, whose new name says it.
    [held, setHeld] = useState(false),
    [expanded, expand] = useState("");
  const limit = Math.min(10000, Math.max(1, Math.floor(capacity) || 500));
  const list = useRef<HTMLDivElement>(null),
    buffer = useRef<LogEntry[]>([]),
    stopped = useRef(false),
    follow = useRef(true);
  useEffect(() => {
    let live = true,
      frame = 0,
      drops = 0;
    buffer.current = buffer.current.slice(-limit);
    function flush() {
      frame = 0;
      if (!live) return;
      if (!stopped.current) setRows(buffer.current.slice());
      if (drops) {
        const n = drops;
        setLost((old) => old + n);
        drops = 0;
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(flush);
    }
    setError(false);
    let stop: (() => void) | undefined;
    try {
      stop = subscribe({
        append(batch) {
          if (!live) return;
          const extra = Math.max(
            0,
            buffer.current.length + batch.length - limit,
          );
          drops += extra;
          if (extra) buffer.current.splice(0, extra);
          buffer.current.push(...batch.slice(-limit));
          schedule();
        },
        dropped(count) {
          if (!live) return;
          drops += count;
          schedule();
        },
        disconnected() {
          if (live) setError(true);
        },
      });
    } catch {
      setError(true);
    }
    schedule();
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      stop?.();
    };
  }, [subscribe, attempt, limit]);
  useEffect(() => {
    if (!paused && follow.current && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [rows, paused, query]);
  function pause(next: boolean) {
    stopped.current = next;
    setPaused(next);
    setHeld(false);
    if (!next) {
      follow.current = true;
      expand("");
      setRows(buffer.current.slice());
    }
  }
  function hold() {
    stopped.current = true;
    setPaused(true);
    setHeld(true);
  }
  const toggle = useCallback((id: string) => {
    if (!stopped.current) hold();
    expand((open) => (open === id ? "" : id));
  }, []);
  const filtered = rows.filter((r) =>
    (r.level + " " + r.message).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div
      {...rootAttributes(host, "live-log-viewer", "nf-box nf-stack nf-observe")}
    >
      <div className="nf-row">
        <strong>
          {t(error ? "disconnected" : paused ? "paused" : "live")}
        </strong>
        <Button onClick={() => pause(!paused)}>
          {t(paused ? "resume" : "pause")}
        </Button>
        <input
          type="search"
          aria-label={t("search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
        />
        <span className="nf-muted">
          {t("shown", { count: filtered.length })} ·{" "}
          {t("dropped", { count: lost })} ·{" "}
          {t("reconnects", { count: attempt })}
        </span>
      </div>
      <LiveMessage className="nf-visually-hidden">
        {held && t("paused")}
      </LiveMessage>
      {error && (
        <div role="alert">
          {t("interrupted")}{" "}
          <Button onClick={() => reconnect(attempt + 1)}>
            {t("reconnect")}
          </Button>
        </div>
      )}
      <div
        className="nf-log"
        ref={list}
        tabIndex={0}
        aria-label={t("stream")}
        role="region"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 8;
          if (!follow.current && !stopped.current) hold();
        }}
      >
        {!filtered.length && t(rows.length ? "noMatches" : "waiting")}
        {filtered.map((r) => (
          <LogRow
            key={r.id}
            row={r}
            query={query}
            open={expanded === r.id}
            onToggle={toggle}
            redact={redact}
          />
        ))}
      </div>
    </div>
  );
}
