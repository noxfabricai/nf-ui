"use client";
import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, StatusIndicator } from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { CodeArea, Segmented } from "./editor-parts.js";
import { jsonErrorPosition, lineAndColumn } from "./json-position.js";
import { FieldInputs } from "./provisioning.js";
import {
  configurationDiff,
  validateFields,
  type DiffRow,
  type ResourceField,
  type ResourceValues,
} from "./lifecycle-models.js";
import {
  configErrors,
  modelError,
  type LocalizableError,
} from "./model-messages.js";
import { rootAttributes, type RootProps } from "./root.js";

/** The content of a configuration, such as a parsed JSON or YAML object. */
export type ConfigDocument = Record<string, unknown>;
type Mode = "Form" | "JSON" | "YAML";
/** Supplies YAML mode. `@noxfabric/ui/yaml` provides one built on the optional `yaml` peer. */
export type ConfigCodec = {
  parse: (text: string) => unknown;
  stringify: (value: unknown) => string;
};
export type ConfigState = {
  value: ConfigDocument;
  dirty: boolean;
  valid: boolean;
  errors: Record<string, string>;
};
export type ConfigurationEditorProps = RootProps & {
  defaultValue: ConfigDocument;
  fields: ResourceField[];
  yaml?: ConfigCodec;
  onChange: (state: ConfigState) => void;
  messages?: MessageOverrides<"ConfigurationEditor">;
};
function parse(text: string, mode: Mode, yaml?: ConfigCodec): ConfigDocument {
  let parsed: unknown;
  if (mode === "JSON") {
    try {
      parsed = JSON.parse(text);
    } catch {
      throw modelError(
        Error,
        configErrors,
        "jsonSyntax",
        lineAndColumn(text, jsonErrorPosition(text)),
      );
    }
  } else parsed = yaml!.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw modelError(Error, configErrors, "objectRoot");
  JSON.stringify(parsed, (_, v) => {
    if (typeof v === "number" && !Number.isFinite(v))
      throw modelError(Error, configErrors, "finiteNumbers");
    return v;
  });
  return parsed as ConfigDocument;
}
export function ConfigurationEditor({
  defaultValue,
  fields,
  yaml,
  onChange,
  messages,
  ...host
}: ConfigurationEditorProps) {
  const { t, describe } = useCopy(
    "ConfigurationEditor",
    english.ConfigurationEditor,
    messages,
  );
  const [value, setValue] = useState(defaultValue),
    [mode, setMode] = useState<Mode>("Form"),
    [source, setSource] = useState(""),
    [problem, setProblem] = useState<unknown>(null);
  const errorId = useId();
  const baseline = useRef(JSON.stringify(defaultValue));
  const dirty = !!problem || JSON.stringify(value) !== baseline.current;
  const errors = validateFields(fields, value as ResourceValues, t);
  function change(next: ConfigDocument) {
    const validation = validateFields(fields, next as ResourceValues, t);
    setProblem(null);
    setValue(next);
    onChange({
      value: next,
      dirty: JSON.stringify(next) !== baseline.current,
      valid: !Object.keys(validation).length,
      errors: validation,
    });
  }
  function edit(text: string) {
    setSource(text);
    let next: ConfigDocument;
    try {
      next = parse(text, mode, yaml);
    } catch (e) {
      setProblem(e);
      onChange({
        value,
        dirty: true,
        valid: false,
        errors: { source: describe(e) },
      });
      return;
    }
    change(next);
  }
  function switchMode(next: Mode) {
    if (next === mode) return;
    setSource(
      next === "YAML" ? yaml!.stringify(value) : JSON.stringify(value, null, 2),
    );
    setMode(next);
  }
  const invalid = !!problem || Object.keys(errors).length > 0;
  const line = (problem as Partial<LocalizableError> | null)?.messageParams
    ?.line;
  const modes: Mode[] = yaml ? ["Form", "JSON", "YAML"] : ["Form", "JSON"];
  return (
    <div
      {...rootAttributes(
        host,
        "configuration-editor",
        "nf-box nf-editor nf-life",
      )}
    >
      <div className="nf-editor-head">
        <Segmented
          value={mode}
          options={modes.map((name) => ({
            value: name,
            label: name === "Form" ? t("form") : name,
            disabled: !!problem && name !== mode,
          }))}
          onChange={switchMode}
        />
        <LiveMessage className="nf-row">
          <StatusIndicator status={dirty ? "info" : "neutral"}>
            {t(dirty ? "modified" : "unchanged")}
          </StatusIndicator>{" "}
          <StatusIndicator status={invalid ? "danger" : "success"}>
            {t(invalid ? "invalid" : "valid")}
          </StatusIndicator>
        </LiveMessage>
      </div>
      {mode === "Form" ? (
        <FieldInputs
          fields={fields}
          values={value as ResourceValues}
          errors={errors}
          onChange={change}
          choose={t("choose")}
        />
      ) : (
        <div className="nf-field">
          <CodeArea
            aria-label={t("source", { format: mode })}
            value={source}
            errorLines={typeof line === "number" ? [line] : undefined}
            aria-invalid={!!problem}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(e) => edit(e.target.value)}
          />
          <div id={errorId}>
            {problem ? (
              <div role="alert" className="nf-field-error">
                {describe(problem)}
              </div>
            ) : (
              Object.entries(errors).map(([key, v]) => (
                <div role="alert" className="nf-field-error" key={key}>
                  {key} · {v}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type DiffLine = {
  before?: DiffRow;
  after?: DiffRow;
  /** Position among the changes. Unset for a line that is the same. */
  change?: number;
};
/** The indentation and the key, which stay when only a value changes. */
const lineKey = (text: string) => text.match(/^\s*("(?:[^"\\]|\\.)*": )?/)![0];
/** Puts the old and the new version of a changed line beside each other. */
function alignRows(rows: DiffRow[]) {
  const lines: DiffLine[] = [];
  let changes = 0;
  for (let i = 0; i < rows.length;) {
    if (rows[i].kind === "same") {
      lines.push({ before: rows[i], after: rows[i] });
      i++;
      continue;
    }
    const removed: DiffRow[] = [],
      added: DiffRow[] = [];
    for (; i < rows.length && rows[i].kind !== "same"; i++)
      (rows[i].kind === "remove" ? removed : added).push(rows[i]);
    const byKey = new Map<string, number[]>();
    for (let at = added.length - 1; at >= 0; at--) {
      const key = lineKey(added[at].text);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key)!.push(at);
    }
    let next = 0;
    const push = (before?: DiffRow, after?: DiffRow) =>
      lines.push({ before, after, change: changes++ });
    for (const row of removed) {
      const matches = byKey.get(lineKey(row.text));
      while (matches?.length && matches[matches.length - 1] < next)
        matches.pop();
      const match = matches?.pop();
      if (match === undefined) {
        push(row);
        continue;
      }
      while (next < match) push(undefined, added[next++]);
      push(row, added[next++]);
    }
    while (next < added.length) push(undefined, added[next++]);
  }
  return { lines, changes };
}
const inWord = (char: string | undefined) =>
  char !== undefined && /[\p{L}\p{N}\p{Cs}_.]/u.test(char);
/** Lengths of the shared start and end of two lines, cut between words. */
function sharedEnds(a: string, b: string) {
  const shortest = Math.min(a.length, b.length);
  let start = 0,
    end = 0;
  while (start < shortest && a[start] === b[start]) start++;
  while (start && inWord(a[start - 1])) start--;
  while (
    end < shortest - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++;
  while (end && inWord(a[a.length - end])) end--;
  return [start, end] as const;
}
/** One side of a line. The changed part is marked when there is another side. */
function diffText(row: DiffRow, other?: DiffRow) {
  const { kind, text } = row;
  let content: ReactNode = text;
  if (other && other !== row) {
    const [start, end] = sharedEnds(text, other.text);
    const stop = text.length - end;
    if (stop > start)
      content = (
        <>
          {text.slice(0, start)}
          <mark>{text.slice(start, stop)}</mark>
          {text.slice(stop)}
        </>
      );
  }
  return (
    <code>
      {kind === "add" ? "+ " : kind === "remove" ? "- " : "  "}
      {content}
    </code>
  );
}
/** Only the two lines that change render when people go to another change. */
const Line = /* @__PURE__ */ memo(function Line({
  line: { before: old, after: now, change },
  split,
  isCurrent,
}: {
  line: DiffLine;
  split: boolean;
  isCurrent: boolean;
}) {
  const state = {
    "data-change": change,
    "aria-current": isCurrent || undefined,
  };
  if (split)
    return (
      <tr {...state}>
        <td data-kind={old?.kind}>{old?.before}</td>
        <td data-kind={old?.kind}>{old && diffText(old, now)}</td>
        <td data-kind={now?.kind}>{now?.after}</td>
        <td data-kind={now?.kind}>{now && diffText(now, old)}</td>
      </tr>
    );
  return [old, now === old ? undefined : now].map(
    (row, side) =>
      row && (
        <tr key={side} {...state} data-kind={row.kind}>
          <td>{row.before}</td>
          <td>{row.after}</td>
          <td>{diffText(row, side ? old : now)}</td>
        </tr>
      ),
  );
});
const arrows = { previous: "m4 10 4-4 4 4", next: "m4 6 4 4 4-4" };
function Arrow({ name }: { name: keyof typeof arrows }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={arrows[name]} />
    </svg>
  );
}

export type DiffViewerProps = RootProps & {
  before: ConfigDocument;
  after: ConfigDocument;
  mask?: string[];
  messages?: MessageOverrides<"DiffViewer">;
};
/** Two columns of configuration need about this much room. */
const splitWidth = 560;
export function DiffViewer({
  before,
  after,
  mask,
  messages,
  ...host
}: DiffViewerProps) {
  const { t } = useCopy("DiffViewer", english.DiffViewer, messages);
  const [wantsSplit, setWantsSplit] = useState(true),
    [narrow, setNarrow] = useState(false),
    [index, setIndex] = useState(0);
  const root = useRef<HTMLDivElement>(null),
    body = useRef<HTMLTableSectionElement>(null);
  const diff = useMemo(() => {
    try {
      const rows = configurationDiff(before, after, mask);
      return {
        ...alignRows(rows),
        patch: rows
          .map(
            (r) =>
              (r.kind === "same" ? " " : r.kind === "add" ? "+" : "-") + r.text,
          )
          .join("\n"),
      };
    } catch {
      return null;
    }
  }, [before, after, mask]);
  const available = !!diff;
  useEffect(() => {
    if (!root.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      // A hidden view has no width.
      if (contentRect.width) setNarrow(contentRect.width < splitWidth);
    });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [available]);
  if (!diff)
    return (
      <p {...rootAttributes(host, "diff-viewer")} role="alert">
        {t("unavailable")}
      </p>
    );
  const { lines, changes, patch } = diff;
  const split = wantsSplit && !narrow;
  const selected = index % changes;
  function jump(delta: number) {
    const next = (selected + delta + changes) % changes;
    setIndex(next);
    body.current
      ?.querySelector(`[data-change="${next}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }
  return (
    <div
      {...rootAttributes(host, "diff-viewer", "nf-box nf-stack nf-life")}
      ref={root}
    >
      <div className="nf-diff-toolbar">
        <output>
          {changes
            ? t("changeOf", { position: selected + 1, count: changes })
            : t("noChanges")}
        </output>
        {(["previous", "next"] as const).map((name) => {
          const label = t(`${name}Change`);
          return (
            <Button
              key={name}
              size="small"
              icon={<Arrow name={name} />}
              aria-label={label}
              title={label}
              disabled={!changes}
              onClick={() => jump(name === "next" ? 1 : -1)}
            />
          );
        })}
        <span className="nf-spacer" />
        {!narrow && (
          <Button size="small" onClick={() => setWantsSplit(!split)}>
            {t(split ? "inline" : "sideBySide")}
          </Button>
        )}
        <CopyButton size="small" text={patch} label={t("copy")} />
      </div>
      <div className="nf-overflow nf-patch" tabIndex={0}>
        <table aria-label={t("label")} data-split={split || undefined}>
          <thead>
            <tr>
              {(split
                ? (["oldLine", "before", "newLine", "after"] as const)
                : (["oldLine", "newLine", "content"] as const)
              ).map((h) => (
                <th key={h} scope="col">
                  {t(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={body}>
            {lines.map((line) => (
              <Line
                key={`${line.before?.before}-${line.after?.after}`}
                line={line}
                split={split}
                isCurrent={line.change === selected}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
