"use client";
import { useState } from "react";
import {
  BulkActionBar,
  DataTable,
  FilterBuilder,
  type DataTableProps,
} from "@noxfabric/ui";

type Row = Record<string, string | number | null>;
const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 50));
/** Selection and filters need callbacks, so they live in a client module. */
export function LocalizedTable({
  action,
  ...table
}: Pick<
  DataTableProps<Row>,
  "label" | "page" | "pageSize" | "total" | "pageHref"
> & {
  action: string;
  rows: Row[];
  columns: Extract<DataTableProps<Row>["columns"][number], { field: string }>[];
}) {
  const [selection, setSelection] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  return (
    <>
      <FilterBuilder
        fields={{ number: "text", amount: "number" }}
        query={query}
        onApply={setQuery}
      />
      <DataTable
        {...table}
        mode="server"
        rowKey="number"
        selection={selection}
        onSelectionChange={setSelection}
      />
      <BulkActionBar
        selection={selection}
        matching={table.rows.map((row) => String(row.number))}
        actions={[{ label: action, run: wait }]}
        onClear={() => setSelection([])}
      />
    </>
  );
}
