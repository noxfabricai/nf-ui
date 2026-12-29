"use client";
import { useEffect, useId, useRef, useState } from "react";
import * as english from "./catalog.js";
import { Field, RadioGroup, Select, TextInput } from "./forms.js";
import { formatDate } from "./format-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button } from "./primitives.js";
import {
  resolveTime,
  localTime,
  encodeTimeRange,
  type TimeRange,
} from "./observability.js";
import { rootAttributes, type RootProps } from "./root.js";
export type TimeRangePickerProps = RootProps & {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
  zones?: string[];
  now?: () => number;
  presets?: readonly { minutes: number; label: string }[];
  messages?: MessageOverrides<"TimeRangePicker">;
};
const presets = {
  15: "last15Minutes",
  60: "lastHour",
  360: "last6Hours",
  1440: "lastDay",
  10080: "last7Days",
} as const;
const boundLabels = [
  "start",
  "end",
  "comparisonStart",
  "comparisonEnd",
] as const;
function comparisonOf({ start, end, comparison }: TimeRange) {
  if (!comparison) return "none";
  return comparison.end === start && comparison.start === start - (end - start)
    ? "previous"
    : "custom";
}
export function TimeRangePicker({
  value,
  onChange,
  zones = ["America/New_York", "Europe/London", "Asia/Kolkata", "Asia/Tokyo"],
  now = Date.now,
  presets: suppliedPresets,
  messages,
  ...host
}: TimeRangePickerProps) {
  const {
    t,
    describe,
    locale = "en-US",
  } = useCopy("TimeRangePicker", english.TimeRangePicker, messages);
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false),
    [zone, setZone] = useState(value.zone),
    [preset, setPreset] = useState("custom"),
    [compare, setCompare] = useState(comparisonOf(value)),
    [fold, setFold] = useState<"earlier" | "later">("earlier"),
    [failure, setFailure] = useState<{ error: unknown; bound: number } | null>(
      null,
    );
  const [bounds, setBounds] = useState<string[]>([]);
  /** The preset behind the current value, which only has absolute times. */
  const [applied, setApplied] = useState({ signature: "", minutes: 0 });
  const signature = encodeTimeRange(value);
  const choices = suppliedPresets
    ? suppliedPresets.filter(
        ({ minutes }) => Number.isSafeInteger(minutes) && minutes > 0,
      )
    : Object.entries(presets).map(([minutes, key]) => ({
        minutes: Number(minutes),
        label: t(key),
      }));
  const current =
    applied.signature === signature
      ? choices.find(({ minutes }) => minutes === applied.minutes)
      : undefined;
  function reset() {
    setZone(value.zone);
    setCompare(comparisonOf(value));
    setPreset(current ? String(current.minutes) : "custom");
    setFold("earlier");
    setBounds([]);
    setFailure(null);
  }
  useEffect(reset, [signature]);
  useEffect(() => {
    if (!open) return;
    // Moves the panel back when it would pass the end of the page.
    const box = panel.current!;
    const { left, right } = box.getBoundingClientRect();
    const over = right + 8 - document.documentElement.clientWidth;
    if (over > 0)
      box.style.left = -Math.min(over, Math.max(0, left - 8)) + "px";
    function leave(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
    };
  }, [open]);

  const chosen = choices.find(({ minutes }) => String(minutes) === preset);
  const span = value.end - value.start;
  const times = [
    value.start,
    value.end,
    value.comparison?.start ?? value.start - span,
    value.comparison?.end ?? value.start,
  ];
  const inputs = times.map((ms, i) => bounds[i] ?? localTime(ms, zone));
  const isShown = (bound: number) =>
    bound < 2 ? !chosen : compare === "custom";
  function apply() {
    let range: TimeRange;
    let bound = 0;
    try {
      const read = (i: number) => {
        bound = i;
        return bounds[i] === undefined
          ? times[i]
          : resolveTime(inputs[i], zone, fold);
      };
      const from = chosen ? 0 : read(0);
      const end = chosen ? now() : read(1);
      const start = chosen ? end - chosen.minutes * 60000 : from;
      range = { start, end, zone };
      encodeTimeRange(range);
      if (compare === "previous")
        range.comparison = { start: start - (end - start), end: start };
      if (compare === "custom")
        range.comparison = { start: read(2), end: read(3) };
      encodeTimeRange(range);
    } catch (error) {
      setFailure({ error, bound });
      return;
    }
    setFailure(null);
    setApplied({
      signature: encodeTimeRange(range),
      minutes: chosen?.minutes ?? 0,
    });
    close();
    onChange(range);
  }
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  const stamp = (time: number, options: Intl.DateTimeFormatOptions) =>
    formatDate(time, locale, { timeZone: value.zone, ...options });
  const day = (time: number) =>
    stamp(time, { year: "numeric", month: "short", day: "numeric" });
  const clock = (time: number) =>
    stamp(time, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const period =
    `${day(value.start)}, ${clock(value.start)} – ` +
    (day(value.start) === day(value.end) ? "" : day(value.end) + ", ") +
    clock(value.end);
  const field = (i: number) => (
    <Field
      key={boundLabels[i]}
      label={t(boundLabels[i])}
      error={failure?.bound === i ? describe(failure.error) : undefined}
    >
      <TextInput
        type="datetime-local"
        step={1}
        value={inputs[i]}
        onChange={(e) => {
          const next = bounds.slice();
          next[i] = e.target.value;
          setBounds(next);
          setFailure(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          apply();
        }}
      />
    </Field>
  );
  return (
    <div
      {...rootAttributes(host, "time-range-picker", "nf-range")}
      ref={root}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <Button
        ref={trigger}
        className="nf-range-trigger"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title={`${new Date(value.start).toISOString()} – ${new Date(value.end).toISOString()}`}
        icon={
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor">
            <circle cx="8" cy="8" r="6.25" strokeWidth="1.5" />
            <path d="M8 4.5V8l2.5 1.5" strokeWidth="1.5" />
          </svg>
        }
        iconEnd={
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor">
            <path d="m4.5 6.5 3.5 3.5 3.5-3.5" strokeWidth="1.5" />
          </svg>
        }
        onClick={() => {
          reset();
          setOpen(!open);
        }}
      >
        <span>
          <span className="nf-visually-hidden">{t("timeRange")} </span>
          {current?.label ?? period}{" "}
          <span className="nf-range-zone">
            {value.zone}
            {value.comparison && " · " + t("compared")}
          </span>
        </span>
      </Button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="group"
          aria-label={t("timeRange")}
          className="nf-box nf-stack nf-observe nf-range-panel"
        >
          <RadioGroup
            className="nf-range-presets"
            label={t("period")}
            name={id + "-period"}
            value={chosen ? preset : "custom"}
            onChange={(e) => {
              setPreset(e.target.value);
              setFailure(null);
            }}
            options={[
              ...choices.map(({ minutes, label }) => ({
                value: String(minutes),
                label,
              })),
              { value: "custom", label: t("absolute") },
            ]}
          />
          <div className="nf-range-fields">
            {!chosen && [field(0), field(1)]}
            <Field label={t("timeZone")}>
              <Select
                value={zone}
                onChange={(e) => {
                  setZone(e.target.value);
                  setBounds([]);
                  setFailure(null);
                }}
              >
                {Array.from(new Set(["UTC", value.zone, ...zones])).map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </Select>
            </Field>
            <Field label={t("comparison")}>
              <Select
                value={compare}
                onChange={(e) => {
                  setCompare(e.target.value as typeof compare);
                  setFailure(null);
                }}
              >
                <option value="none">{t("none")}</option>
                <option value="previous">{t("previousPeriod")}</option>
                <option value="custom">{t("custom")}</option>
              </Select>
            </Field>
            {compare === "custom" && [field(2), field(3)]}
            {zone !== "UTC" && (isShown(0) || isShown(2)) && (
              <Field label={t("repeatedTimes")}>
                <Select
                  value={fold}
                  onChange={(e) => setFold(e.target.value as typeof fold)}
                >
                  <option value="earlier">{t("firstOccurrence")}</option>
                  <option value="later">{t("secondOccurrence")}</option>
                </Select>
              </Field>
            )}
          </div>
          {failure && !isShown(failure.bound) && (
            <div role="alert">{describe(failure.error)}</div>
          )}
          <div className="nf-panel-foot">
            <Button tone="primary" onClick={apply}>
              {t("apply")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
