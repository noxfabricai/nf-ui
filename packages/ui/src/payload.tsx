"use client";
import { useMemo, useState, useRef, useEffect } from "react";
import { Button } from "./primitives.js";
import { CopyButton } from "./copy-button.js";
type Redactor = (value: unknown) => unknown;
export type JSONInspectorProps = {
  value: unknown;
  parseText?: boolean;
  redact?: Redactor;
  maxBytes?: number;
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
}: JSONInspectorProps) {
  try {
    const limit = Math.max(1, Math.min(2097152, maxBytes));
    const source = parseText ? String(value) : JSON.stringify(value);
    if (
      source.length > limit ||
      new TextEncoder().encode(source).length > limit
    )
      return "Payload exceeds the byte limit.";
    const raw: unknown = JSON.parse(source);
    const sanitized = redact ? redact(raw) : raw;
    const text = JSON.stringify(sanitized, null, 2);
    if (new TextEncoder().encode(text).length > limit * 4)
      return "Formatted payload exceeds the byte limit.";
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
    return e instanceof RangeError
      ? "Payload too large or deeply nested."
      : "Cannot inspect payload. Check JSON and redaction settings.";
  }
}
export function JSONInspector({
  value,
  parseText,
  redact,
  maxBytes,
}: JSONInspectorProps) {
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
  if (typeof prepared === "string") return <div role="alert">{prepared}</div>;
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
    <div className="nf-box nf-stack nf-observe">
      <div className="nf-row">
        <input
          type="search"
          aria-label="Search JSON"
          placeholder="Search keys or values"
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
                ? (index % matches.length) + 1 + " of " + matches.length
                : "No matches"}
            </output>
            <Button
              disabled={!hit}
              onClick={() =>
                setIndex((index + matches.length - 1) % matches.length)
              }
            >
              Previous
            </Button>
            <Button
              disabled={!hit}
              onClick={() => setIndex((index + 1) % matches.length)}
            >
              Next
            </Button>
          </>
        )}
        <Button onClick={download}>Download JSON</Button>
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
                  ? (Array.isArray(e.value) ? "Array" : "Object") +
                    " · " +
                    Object.keys(e.value as object).length
                  : ": " + JSON.stringify(e.value)}
              </code>
            </button>
          );
        })}
      </div>
      <div className="nf-row">
        <code>{active.path}</code>
        <CopyButton text={active.path} label="Copy path" />
        <CopyButton
          text={JSON.stringify(active.value, null, 2)}
          label="Copy value"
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
export type LiveLogViewerProps = {
  subscribe: (sink: LogSink) => () => void;
  capacity?: number;
  redact?: Redactor;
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
export function LiveLogViewer({
  subscribe,
  capacity = 500,
  redact,
}: LiveLogViewerProps) {
  const [rows, setRows] = useState<LogEntry[]>([]),
    [query, setQuery] = useState(""),
    [paused, setPaused] = useState(false),
    [error, setError] = useState(false),
    [attempt, reconnect] = useState(0),
    [lost, setLost] = useState(0),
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
    if (!next) {
      follow.current = true;
      expand("");
      setRows(buffer.current.slice());
    }
  }
  const filtered = rows.filter((r) =>
    (r.level + " " + r.message).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="nf-box nf-stack nf-observe">
      <div className="nf-row">
        <strong>{error ? "Disconnected" : paused ? "Paused" : "Live"}</strong>
        <Button onClick={() => pause(!paused)}>
          {paused ? "Resume" : "Pause"}
        </Button>
        <input
          type="search"
          aria-label="Search logs"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search logs"
        />
        <span className="nf-muted">
          {filtered.length} shown · {lost} dropped or evicted · {attempt}{" "}
          reconnects
        </span>
      </div>
      {error && (
        <div role="alert">
          Stream interrupted.{" "}
          <Button onClick={() => reconnect(attempt + 1)}>Reconnect</Button>
        </div>
      )}
      <div
        className="nf-log"
        ref={list}
        tabIndex={0}
        aria-label="Log stream"
        role="region"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 8;
          if (!follow.current && !stopped.current) pause(true);
        }}
      >
        {!filtered.length &&
          (rows.length ? "No matching logs" : "Waiting for records…")}
        {filtered.map((r) => (
          <div key={r.id}>
            <button
              type="button"
              aria-expanded={expanded === r.id}
              onClick={() => {
                pause(true);
                expand(expanded === r.id ? "" : r.id);
              }}
            >
              <time title={new Date(r.time).toISOString()}>
                {new Date(r.time).toISOString().slice(11, 23)}Z
              </time>{" "}
              <b>{highlight(r.level, query)}</b> {highlight(r.message, query)}
            </button>
            {expanded === r.id && (
              <JSONInspector
                value={r.data ?? { message: r.message }}
                redact={redact}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
