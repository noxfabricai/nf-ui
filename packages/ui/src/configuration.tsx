"use client";
import { useState, useRef, useMemo, useId } from "react";
import * as english from "./catalog.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button } from "./primitives.js";
import { CopyButton } from "./copy-button.js";
import { TextArea } from "./forms.js";
import { FieldInputs } from "./provisioning.js";
import {
  configurationDiff,
  validateFields,
  type ResourceField,
  type ResourceValues,
} from "./lifecycle-models.js";
import { configErrors, modelError } from "./model-messages.js";
import { rootAttributes, type RootProps } from "./root.js";

type Config = Record<string, unknown>;
type Mode = "Form" | "JSON" | "YAML";
/** Supplies YAML mode. `@noxfabric/ui/yaml` provides one built on the optional `yaml` peer. */
export type ConfigCodec = {
  parse: (text: string) => unknown;
  stringify: (value: unknown) => string;
};
export type ConfigState = {
  value: Config;
  dirty: boolean;
  valid: boolean;
  errors: Record<string, string>;
};
export type ConfigurationEditorProps = RootProps & {
  initial: Config;
  fields: ResourceField[];
  yaml?: ConfigCodec;
  onChange: (state: ConfigState) => void;
  messages?: MessageOverrides<"ConfigurationEditor">;
};
function parse(text: string, mode: Mode, yaml?: ConfigCodec): Config {
  let parsed: unknown;
  if (mode === "JSON") {
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      const message = (e as Error).message;
      const position = Number(
        message.match(/position (\d+)/)?.[1] ?? text.length,
      );
      const lines = text.slice(0, position).split("\n");
      throw modelError(Error, configErrors, "jsonSyntax", {
        line: lines.length,
        column: lines[lines.length - 1].length + 1,
      });
    }
  } else parsed = yaml!.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw modelError(Error, configErrors, "objectRoot");
  JSON.stringify(parsed, (_, v) => {
    if (typeof v === "number" && !Number.isFinite(v))
      throw modelError(Error, configErrors, "finiteNumbers");
    return v;
  });
  return parsed as Config;
}
export function ConfigurationEditor({
  initial,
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
  const [value, setValue] = useState(initial),
    [mode, setMode] = useState<Mode>("Form"),
    [source, setSource] = useState(""),
    [problem, setProblem] = useState<unknown>(null);
  const errorId = useId();
  const baseline = useRef(JSON.stringify(initial));
  const dirty = !!problem || JSON.stringify(value) !== baseline.current;
  const errors = validateFields(fields, value as ResourceValues, t);
  function change(next: Config) {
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
    let next: Config;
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
  return (
    <div
      {...rootAttributes(
        host,
        "configuration-editor",
        "nf-box nf-stack nf-life",
      )}
    >
      <div className="nf-row">
        {(yaml
          ? (["Form", "JSON", "YAML"] as const)
          : (["Form", "JSON"] as const)
        ).map((name) => (
          <Button
            key={name}
            aria-pressed={name === mode}
            disabled={!!problem && name !== mode}
            onClick={() => switchMode(name)}
          >
            {name === "Form" ? t("form") : name}
          </Button>
        ))}
        <LiveMessage>
          {t(dirty ? "modified" : "unchanged")} ·{" "}
          {t(problem || Object.keys(errors).length ? "invalid" : "valid")}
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
        <>
          <TextArea
            code
            aria-label={t("source", { format: mode })}
            value={source}
            rows={10}
            spellCheck={false}
            aria-invalid={!!problem}
            aria-describedby={
              problem || Object.keys(errors).length ? errorId : undefined
            }
            onChange={(e) => edit(e.target.value)}
          />
          <div className="nf-stack" id={errorId}>
            {problem ? (
              <span role="alert">{describe(problem)}</span>
            ) : (
              Object.entries(errors).map(([key, v]) => (
                <span role="alert" key={key}>
                  {key} · {v}
                </span>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

export type DiffViewerProps = RootProps & {
  before: Config;
  after: Config;
  mask?: string[];
  messages?: MessageOverrides<"DiffViewer">;
};
export function DiffViewer({ before, after, mask, messages, ...host }: DiffViewerProps) {
  const { t } = useCopy("DiffViewer", english.DiffViewer, messages);
  const [split, setSplit] = useState(true),
    [index, setIndex] = useState(0),
    root = useRef<HTMLTableSectionElement>(null);
  const diff = useMemo(() => {
    try {
      const rows = configurationDiff(before, after, mask);
      return {
        rows,
        hits: rows.flatMap((r, i) => (r.kind === "same" ? [] : [i])),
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
  if (!diff)
    return (
      <p {...rootAttributes(host, "diff-viewer")} role="alert">
        {t("unavailable")}
      </p>
    );
  const { rows, hits, patch } = diff;
  const selected = index % hits.length;
  function jump(delta: number) {
    const next = (selected + delta + hits.length) % hits.length;
    setIndex(next);
    root.current
      ?.querySelectorAll("tr")
      [hits[next]]?.scrollIntoView({ block: "nearest" });
  }
  return (
    <div {...rootAttributes(host, "diff-viewer", "nf-box nf-stack nf-life")}>
      <div className="nf-row">
        <Button onClick={() => setSplit(!split)}>
          {t(split ? "inline" : "sideBySide")}
        </Button>
        <Button disabled={!hits.length} onClick={() => jump(-1)}>
          {t("previousChange")}
        </Button>
        <Button disabled={!hits.length} onClick={() => jump(1)}>
          {t("nextChange")}
        </Button>
        <output>
          {hits.length
            ? t("changeOf", { position: selected + 1, count: hits.length })
            : t("noChanges")}
        </output>
        <CopyButton text={patch} label={t("copy")} />
      </div>
      <div className="nf-overflow nf-patch" tabIndex={0}>
        <table aria-label={t("label")}>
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
          <tbody ref={root}>
            {rows.map((r, i) => (
              <tr
                key={String(r.before) + "-" + r.after}
                aria-current={hits[selected] === i}
                data-kind={r.kind}
              >
                <td>{r.before}</td>
                {split && (
                  <td>
                    {r.before && (
                      <code>
                        {r.kind === "remove" ? "- " : ""}
                        {r.text}
                      </code>
                    )}
                  </td>
                )}
                <td>{r.after}</td>
                <td>
                  {(!split || r.after) && (
                    <code>
                      {r.kind === "add"
                        ? "+ "
                        : r.kind === "remove"
                          ? "- "
                          : ""}
                      {r.text}
                    </code>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
