"use client";
import { useState, useEffect } from "react";
import { Button } from "./primitives.js";
import {
  resolveTime,
  localTime,
  encodeTimeRange,
  type TimeRange,
} from "./observability.js";
export type TimeRangePickerProps = {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
  zones?: string[];
  now?: () => number;
};
export function TimeRangePicker({
  value,
  onChange,
  zones = ["America/New_York", "Europe/London", "Asia/Kolkata", "Asia/Tokyo"],
  now = Date.now,
}: TimeRangePickerProps) {
  const [zone, setZone] = useState(value.zone),
    [preset, setPreset] = useState("custom"),
    [compare, setCompare] = useState(value.comparison ? "custom" : "none"),
    [fold, setFold] = useState<"earlier" | "later">("earlier"),
    [error, setError] = useState("");
  const [bounds, setBounds] = useState<string[]>([]);
  const signature = encodeTimeRange(value);
  useEffect(() => {
    setZone(value.zone);
    setCompare(value.comparison ? "custom" : "none");
    setPreset("custom");
    setBounds([]);
    setError("");
  }, [signature]);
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
      const end = preset === "custom" ? read(1) : now();
      const start =
        preset === "custom" ? read(0) : end - Number(preset) * 60000;
      range = { start, end, zone };
      if (compare === "previous")
        range.comparison = { start: start - (end - start), end: start };
      if (compare === "custom")
        range.comparison = { start: read(2), end: read(3) };
      encodeTimeRange(range);
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    setError("");
    onChange(range);
  }
  return (
    <div className="nf-box nf-stack nf-observe">
      <div className="nf-row">
        <label>
          Period{" "}
          <select value={preset} onChange={(e) => setPreset(e.target.value)}>
            {[15, 60, 360, 1440, 10080].map((m, i) => (
              <option key={m} value={m}>
                Last {["15 minutes", "hour", "6 hours", "day", "7 days"][i]}
              </option>
            ))}
            <option value="custom">Absolute</option>
          </select>
        </label>
        <label>
          Time zone{" "}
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
          Comparison{" "}
          <select value={compare} onChange={(e) => setCompare(e.target.value)}>
            <option value="none">None</option>
            <option value="previous">Previous period</option>
            <option value="custom">Custom</option>
          </select>
        </label>
      </div>
      <div className="nf-row">
        {["Start", "End", "Comparison start", "Comparison end"].map(
          (name, i) =>
            (i < 2 ? preset : compare) === "custom" && (
              <label key={name}>
                {name}{" "}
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
            Repeated local times{" "}
            <select
              value={fold}
              onChange={(e) => setFold(e.target.value as typeof fold)}
            >
              <option value="earlier">First occurrence</option>
              <option value="later">Second occurrence</option>
            </select>
          </label>
        )}
      </div>
      {error && <div role="alert">{error}</div>}
      <div>
        <Button tone="primary" onClick={apply}>
          Apply range
        </Button>
      </div>
    </div>
  );
}
