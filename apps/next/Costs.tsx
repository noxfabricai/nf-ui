"use client";
import { useState } from "react";
import {
  CostExplorer,
  Checkbox,
  QuotaAlerts,
  type CostEntry,
  type CostExport,
} from "@noxfabric/ui";
import { costCsv } from "@noxfabric/ui/models";
import {
  completeThrough,
  costsFor,
  isPeriod,
  periods,
  quotas,
  rangeOf,
  type Period,
} from "./billing-data";
import { Demo } from "./Demo";

function download({ rows, currency, range }: CostExport) {
  const url = URL.createObjectURL(
    new Blob([costCsv(rows, currency)], { type: "text/csv" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "costs-" + new Date(range.start).toISOString().slice(0, 7) + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}
/** The host owns the period, the entries and the file. */
export function Costs({ initial }: { initial: CostEntry[] }) {
  const [period, setPeriod] = useState<Period>("december"),
    [entries, setEntries] = useState(initial),
    [fail, setFail] = useState(false),
    [error, setError] = useState("");
  function load(id: Period) {
    if (fail) {
      setError("Costs could not be loaded. The last known costs are shown.");
      return;
    }
    setError("");
    setPeriod(id);
    setEntries(costsFor(id));
  }
  return (
    <Demo
      controls={
        <Checkbox
          label="Simulate failures"
          checked={fail}
          onChange={(e) => setFail(e.target.checked)}
        />
      }
    >
      <CostExplorer
        entries={entries}
        range={rangeOf(period)}
        currency="USD"
        completeThrough={completeThrough}
        periods={periods}
        period={period}
        onPeriodChange={(id) => isPeriod(id) && load(id)}
        error={error}
        onRetry={() => load(period)}
        onExport={async (request) => {
          if (fail) throw Error("Export failed");
          download(request);
        }}
      />
    </Demo>
  );
}
export function Alerts() {
  const [dismissed, setDismissed] = useState<string[]>([]),
    [fail, setFail] = useState(false);
  return (
    <Demo
      controls={
        <Checkbox
          label="Simulate dismissal failure"
          checked={fail}
          onChange={(e) => setFail(e.target.checked)}
        />
      }
    >
      <QuotaAlerts
        quotas={quotas.filter((quota) => !dismissed.includes(quota.id))}
        onDismiss={async (id) => {
          if (fail) throw Error("Dismissal failed");
          setDismissed((ids) => [...ids, id]);
        }}
      />
    </Demo>
  );
}
