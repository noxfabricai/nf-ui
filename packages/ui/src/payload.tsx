"use client";
import {
  memo,
  useCallback,
  useMemo,
  useState,
  useRef,
  useEffect,
  type CSSProperties,
  type RefObject,
} from "react";
import * as english from "./catalog.js";
import { LiveMessage } from "./live-message.js";
import { Clock, useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { IconButton } from "./icon-button.js";
import { keepFocus } from "./focus.js";
import { Notice } from "./layout.js";
import { rootAttributes, type RootProps } from "./root.js";
import { useRowWindow } from "./row-window.js";
/** Returns a copy of a value without the parts to hide. */
export type PayloadRedactor = (value: unknown) => unknown;
export type JSONInspectorProps = RootProps & {
  value: unknown;
  parseText?: boolean;
  redact?: PayloadRedactor;
  maxBytes?: number;
  messages?: MessageOverrides<"JSONInspector">;
};
type Entry = {
  path: string;
  /** The key as people read it. The root has none. */
  name: string;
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
      name: string,
      label: string,
      parents: string[],
    ) {
      if (entries.length >= 5000 || parents.length > 64) throw RangeError();
      const branch = item !== null && typeof item === "object";
      entries.push({ path, name, label, value: item, branch, parents });
      if (branch)
        for (const [k, v] of Object.entries(item as object)) {
          const next = Array.isArray(item)
            ? "[" + k + "]"
            : "[" + JSON.stringify(k) + "]";
          visit(v, path + next, k, next, [...parents, path]);
        }
    }
    visit(JSON.parse(text), "$", "", "$", []);
    return { entries, text };
  } catch (e) {
    return e instanceof RangeError ? "tooDeep" : "unreadable";
  }
}
const typeOf = (value: unknown) => (value === null ? "null" : typeof value);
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
      <div
        {...rootAttributes(host, "json-inspector", "nf-notice")}
        data-tone="danger"
        role="alert"
      >
        {t(prepared)}
      </div>
    );
  function step(by: number) {
    if (hit) setIndex((index + by + matches.length) % matches.length);
  }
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
      <div className="nf-bar">
        <input
          type="search"
          aria-label={t("search")}
          placeholder={t("placeholder")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            step(e.shiftKey ? -1 : 1);
          }}
        />
        {query && (
          <>
            <output className="nf-muted">
              {hit
                ? t("matchOf", {
                    position: (index % matches.length) + 1,
                    count: matches.length,
                  })
                : t("noMatches")}
            </output>
            <IconButton
              icon="up"
              tip={t("previous")}
              label={t("previous")}
              disabled={!hit}
              onClick={() => step(-1)}
            />
            <IconButton
              icon="down"
              tip={t("next")}
              label={t("next")}
              disabled={!hit}
              onClick={() => step(1)}
            />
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
            <div key={e.path}>
              <button
                type="button"
                ref={activeRow ? chosen : null}
                style={{ paddingInlineStart: 8 + 16 * e.parents.length }}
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
                {e.parents.length > 0 && (
                  <b>
                    {e.name}
                    {!e.branch && ":"}
                  </b>
                )}
                <span data-type={e.branch ? undefined : typeOf(e.value)}>
                  {e.parents.length > 0 && " "}
                  {e.branch
                    ? t(Array.isArray(e.value) ? "array" : "object") +
                      " · " +
                      number(Object.keys(e.value as object).length)
                    : JSON.stringify(e.value)}
                </span>
              </button>
              {activeRow && (
                <span className="nf-json-tools">
                  <CopyButton
                    size="small"
                    iconOnly
                    icon={<PathGlyph />}
                    text={e.path}
                    label={t("copyPath")}
                  />
                  <CopyButton
                    size="small"
                    iconOnly
                    text={JSON.stringify(e.value, null, 2)}
                    label={t("copyValue")}
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
/** An arrow that turns into a nested level. */
function PathGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 2.5V8a2.5 2.5 0 0 0 2.5 2.5h7M10 7.5l3 3-3 3" />
    </svg>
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
  redact?: PayloadRedactor;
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
/** Hosts name their own levels, so the usual names decide the color. */
const levelTone = (level: string) =>
  /^(err|fatal|crit|panic|alert|emerg)/i.test(level)
    ? "danger"
    : /^warn/i.test(level)
      ? "warning"
      : /^(info|notice)/i.test(level)
        ? "info"
        : undefined;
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
  redact?: PayloadRedactor;
}) {
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onToggle(row.id)}
      >
        <Clock time={row.time} milliseconds />{" "}
        <b data-level={levelTone(row.level)}>{highlight(row.level, query)}</b>{" "}
        {/* Plain text needs no element. A log can have 10,000 of these. */}
        {query ? <span>{highlight(row.message, query)}</span> : row.message}
      </button>
      {open && (
        <div className="nf-log-detail nf-flat">
          <JSONInspector
            value={row.data ?? { message: row.message }}
            redact={redact}
          />
        </div>
      )}
    </>
  );
});
/** The records. Of a long log, only those that are needed are on the page. */
function LogRows({
  list,
  rows,
  live,
  stopped,
  hold,
  query,
  expanded,
  onToggle,
  redact,
  messages,
}: {
  list: RefObject<HTMLDivElement | null>;
  rows: LogEntry[];
  live: boolean;
  stopped: RefObject<boolean>;
  hold: () => void;
  query: string;
  expanded: string;
  onToggle: (id: string) => void;
  redact?: PayloadRedactor;
  messages?: MessageOverrides<"LiveLogViewer">;
}) {
  const { t } = useCopy("LiveLogViewer", english.LiveLogViewer, messages);
  const { spans, goTo } = useRowWindow({
    list,
    rows,
    keep: expanded,
    live,
    stopped,
    hold,
  });
  return (
    <>
      {/* One flat list, so that no row is made anew when the spans change. */}
      {spans.flatMap(({ from, to, gap }) =>
        gap === undefined ? (
          rows.slice(from, to).map((row, i) => (
            <div key={row.id} data-row={from + i}>
              <LogRow
                row={row}
                query={query}
                open={expanded === row.id}
                onToggle={onToggle}
                redact={redact}
              />
            </div>
          ))
        ) : (
          // Scrolling and Tab bring these records back. A screen reader that
          // reads without either finds a way to the next one in both directions.
          <div
            key={"gap:" + rows[from - 1].id}
            className="nf-log-gap"
            style={{ height: gap }}
          >
            <span
              className="nf-visually-hidden"
              role="group"
              aria-label={t("records", { from: from + 1, to })}
            >
              {[from, to - 1].map((position) => (
                <button
                  key={position === from ? "first" : "last"}
                  type="button"
                  tabIndex={-1}
                  onClick={() => goTo(position)}
                >
                  {t("goTo", { position: position + 1 })}
                </button>
              ))}
            </span>
          </div>
        ),
      )}
    </>
  );
}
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
  const root = useRef<HTMLDivElement>(null),
    toggleButton = useRef<HTMLButtonElement>(null),
    list = useRef<HTMLDivElement>(null),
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
  const filtered = useMemo(() => {
    const needle = query.toLowerCase();
    return needle
      ? rows.filter((r) =>
          (r.level + " " + r.message).toLowerCase().includes(needle),
        )
      : rows;
  }, [rows, query]);
  const levelWidth = useMemo(
    () => rows.reduce((n, r) => Math.max(n, r.level.length), 4),
    [rows],
  );
  return (
    <div
      {...rootAttributes(host, "live-log-viewer", "nf-box nf-stack nf-observe")}
      ref={root}
    >
      <div className="nf-bar">
        <StatusIndicator
          status={error ? "danger" : paused ? "warning" : "success"}
        >
          {t(error ? "disconnected" : paused ? "paused" : "live")}
        </StatusIndicator>
        <span className="nf-muted nf-spacer">
          {t("shown", { count: filtered.length })}
          {lost > 0 && " · " + t("dropped", { count: lost })}
          {attempt > 0 && " · " + t("reconnects", { count: attempt })}
          {paused && !error && " · " + t("held")}
        </span>
        <div className="nf-bar">
          <input
            type="search"
            aria-label={t("search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
          />
          <Button ref={toggleButton} onClick={() => pause(!paused)}>
            {t(paused ? "resume" : "pause")}
          </Button>
        </div>
      </div>
      <LiveMessage className="nf-visually-hidden">
        {held && t("paused")}
      </LiveMessage>
      {error && (
        <Notice
          tone="danger"
          role="alert"
          actions={
            <Button
              onClick={() =>
                keepFocus(
                  root.current,
                  async () => reconnect(attempt + 1),
                  () => toggleButton.current,
                )
              }
            >
              {t("reconnect")}
            </Button>
          }
        >
          {t("interrupted")}
        </Notice>
      )}
      <div
        className="nf-log"
        ref={list}
        tabIndex={0}
        aria-label={t("stream")}
        role="region"
        style={
          { "--nf-level": Math.min(levelWidth, 10) + "ch" } as CSSProperties
        }
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 8;
          if (!follow.current && !stopped.current) hold();
        }}
      >
        {!filtered.length && (
          <p className="nf-blank">
            {t(rows.length ? "noMatches" : "waiting")}
          </p>
        )}
        {filtered.length > 0 && (
          <LogRows
            list={list}
            rows={filtered}
            live={!paused}
            stopped={stopped}
            hold={hold}
            query={query}
            expanded={expanded}
            onToggle={toggle}
            redact={redact}
            messages={messages}
          />
        )}
      </div>
    </div>
  );
}
