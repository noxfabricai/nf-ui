"use client";
import { useState, useEffect } from "react";
import * as english from "./catalog.js";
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
export function TimeRangePicker({
  value,
  onChange,
  zones = ["America/New_York", "Europe/London", "Asia/Kolkata", "Asia/Tokyo"],
  now = Date.now,
  presets: suppliedPresets,
  messages,
  ...host
}: TimeRangePickerProps) {
  const { t, describe } = useCopy(
    "TimeRangePicker",
    english.TimeRangePicker,
    messages,
  );
  const [zone, setZone] = useState(value.zone),
    [preset, setPreset] = useState("custom"),
    [compare, setCompare] = useState(value.comparison ? "custom" : "none"),
    [fold, setFold] = useState<"earlier" | "later">("earlier"),
    [error, setError] = useState<unknown>(null);
  const [bounds, setBounds] = useState<string[]>([]);
  const signature = encodeTimeRange(value);
  useEffect(() => {
    setZone(value.zone);
    setCompare(value.comparison ? "custom" : "none");
    setPreset("custom");
    setBounds([]);
    setError(null);
  }, [signature]);
  const choices = suppliedPresets
    ? suppliedPresets.filter(({ minutes }) => Number.isSafeInteger(minutes) && minutes > 0)
    : Object.entries(presets).map(([minutes, key]) => ({ minutes: Number(minutes), label: t(key) }));
  const chosen = choices.find(({ minutes }) => String(minutes) === preset);
  const span = value.end - value.start;
  const times = [
    value.start,
    value.end,
    value.comparison?.start ?? value.start - span,
    value.comparison?.end ?? value.start,
  ];
  const inputs = times.map((ms, i) => bounds[i] ?? localTime(ms, zone));
  function apply() {
    let range: TimeRange;
    try {
      const read = (i: number) =>
        bounds[i] === undefined ? times[i] : resolveTime(inputs[i], zone, fold);
      const end = chosen ? now() : read(1);
      const start =
        chosen ? end - chosen.minutes * 60000 : read(0);
      range = { start, end, zone };
      if (compare === "previous")
        range.comparison = { start: start - (end - start), end: start };
      if (compare === "custom")
        range.comparison = { start: read(2), end: read(3) };
      encodeTimeRange(range);
    } catch (e) {
      setError(e);
      return;
    }
    setError(null);
    onChange(range);
  }
  return (
    <div
      {...rootAttributes(
        host,
        "time-range-picker",
        "nf-box nf-stack nf-observe",
      )}
    >
      <div className="nf-row">
        <label>
          {t("period")}{" "}
          <select value={chosen ? preset : "custom"} onChange={(e) => setPreset(e.target.value)}>
            {choices.map(({ minutes, label }) => (
              <option key={minutes} value={minutes}>
                {label}
              </option>
            ))}
            <option value="custom">{t("absolute")}</option>
          </select>
        </label>
        <label>
          {t("timeZone")}{" "}
          <select
            value={zone}
            onChange={(e) => {
              setZone(e.target.value);
              setBounds([]);
            }}
          >
            {Array.from(new Set(["UTC", value.zone, ...zones])).map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <label>
          {t("comparison")}{" "}
          <select value={compare} onChange={(e) => setCompare(e.target.value)}>
            <option value="none">{t("none")}</option>
            <option value="previous">{t("previousPeriod")}</option>
            <option value="custom">{t("custom")}</option>
          </select>
        </label>
      </div>
      <div className="nf-row">
        {boundLabels.map(
          (name, i) =>
            (i < 2 ? !chosen : compare === "custom") && (
              <label key={name}>
                {t(name)}{" "}
                <input
                  type="datetime-local"
                  step={1}
                  value={inputs[i]}
                  onChange={(e) => {
                    const next = bounds.slice();
                    next[i] = e.target.value;
                    setBounds(next);
                  }}
                />
              </label>
            ),
        )}
        {zone !== "UTC" && (
          <label>
            {t("repeatedTimes")}{" "}
            <select
              value={fold}
              onChange={(e) => setFold(e.target.value as typeof fold)}
            >
              <option value="earlier">{t("firstOccurrence")}</option>
              <option value="later">{t("secondOccurrence")}</option>
            </select>
          </label>
        )}
      </div>
      {!!error && <div role="alert">{describe(error)}</div>}
      <div>
        <Button tone="primary" onClick={apply}>
          {t("apply")}
        </Button>
      </div>
    </div>
  );
}
