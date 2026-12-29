"use client";

import { useState } from "react";
import {
  AuditLogExplorer,
  Button,
  DeleteDialog,
  Theme,
  TimeRangePicker,
  type AuditLogExplorerProps,
} from "@noxfabric/ui";

type Query = Parameters<NonNullable<AuditLogExplorerProps["paging"]>["onQuery"]>[0];

export function WorkflowOptionsDemo() {
  const [mode, setMode] = useState<"default" | "protected">();
  const [approved, setApproved] = useState(false);
  const [deleted, setDeleted] = useState("");
  const [query, setQuery] = useState<Query>();
  const [range, setRange] = useState({ start: 0, end: 900000, zone: "UTC" });
  return (
    <Theme theme="system">
      <Button onClick={() => setMode("default")}>Open default deletion</Button>
      <Button onClick={() => { setApproved(false); setMode("protected"); }}>Open protected deletion</Button>
      <div role="status" aria-label="Deletion result">{deleted}</div>
      {mode && (
        <DeleteDialog
          resource="demo"
          dependencies={[]}
          reason={mode === "protected" ? { required: true } : undefined}
          reauthenticate={mode === "protected" ? async () => {
            if (approved) return true;
            setApproved(true);
            return false;
          } : undefined}
          onDelete={async (reason) => {
            if (reason === "Cleanup") throw new Error("Two running jobs still use demo.");
            setDeleted(reason ?? "Deleted");
            setMode(undefined);
          }}
          onCancel={() => setMode(undefined)}
        />
      )}
      <AuditLogExplorer
        records={query ? [{ id: String(query.page), actor: "Billing", resource: "Invoice",
          operation: "View", requestId: "request-" + query.page, outcome: "succeeded",
          time: "2026-12-20T12:00:00Z" }] : []}
        filterControls={["actor", "from"]}
        paging={{ page: query?.page ?? 1, pageCount: 2, onQuery: setQuery }}
      />
      <pre aria-label="Audit query">{JSON.stringify(query)}</pre>
      <TimeRangePicker
        value={range}
        onChange={setRange}
        now={() => 900000}
        presets={[{ minutes: 5, label: "Last five minutes" }]}
      />
      <output aria-label="Range start">{range.start}</output>
    </Theme>
  );
}
