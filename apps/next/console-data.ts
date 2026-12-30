import type { DataTableProps } from "@noxfabric/ui";

export const views = ["invoices", "logs", "audit"] as const;
export type View = (typeof views)[number];
export const isView = (value: unknown): value is View =>
  views.includes(value as View);
export const titles: Record<View, string> = {
  invoices: "Invoices",
  logs: "Delivery logs",
  audit: "Audit records",
};
/** Pages of the console without a table. */
export const pageTitles = { ...titles, mail: "Mail Inbox" };

const day = 86_400_000;
const start = Date.UTC(2026, 11, 1, 9, 30);
const iso = (time: number) => new Date(time).toISOString();
const pageOf = <T>(rows: T[], page: number, size: number) =>
  rows.slice((page - 1) * size, page * size);

const invoices = Array.from({ length: 61 }, (_, i) => ({
  number: "INV-" + (2061 - i),
  issued: iso(start - i * 7 * day),
  status: i === 0 ? "open" : i % 9 === 4 ? "overdue" : "paid",
  amount: 1284.6 + ((i * 377) % 900),
}));
const logs = Array.from({ length: 45 }, (_, i) => ({
  id: "evt_" + (9045 - i),
  time: iso(start - i * 61_000),
  endpoint: i % 3 ? "/orders" : "/invoices",
  status: i % 8 === 2 ? 500 : 200,
  duration: 38 + ((i * 53) % 400),
}));
export const auditRecords = Array.from({ length: 20 }, (_, i) => ({
  id: "aud_" + (1204 - i),
  time: iso(start - i * 3_600_000),
  actor: ["avery@example.com", "sam@example.com", "deploy-bot"][i % 3],
  action: ["key.rotated", "role.updated", "endpoint.paused"][i % 3],
  mfa: i % 3 !== 2,
}));

type Row = Record<string, string | number | boolean>;
/** Everything here is plain data, so either router can send it to the client. */
export type TableConfig = Pick<
  DataTableProps<Row>,
  "label" | "mode" | "page" | "pageSize" | "total" | "hasNext" | "pageHref"
> & {
  rows: Row[];
  rowKey: string;
  rowHref?: string;
  columns: Extract<DataTableProps<Row>["columns"][number], { field: string }>[];
};
export function tableFor(
  view: View,
  requestedPage: unknown,
  base: string,
): TableConfig {
  const page = Math.max(1, Math.floor(Number(requestedPage)) || 1);
  const href = base + "/" + view;
  const pageSize = 10;
  if (view === "invoices")
    return {
      label: "Invoices",
      mode: "server",
      page,
      pageSize,
      total: invoices.length,
      pageHref: { href },
      rows: pageOf(invoices, page, pageSize).map((row) => ({
        ...row,
        url: href + "?record=" + row.number,
      })),
      rowKey: "number",
      columns: [
        { field: "number", label: "Invoice", hrefField: "url", width: 120 },
        { field: "issued", label: "Issued", format: { type: "date" } },
        {
          field: "status",
          label: "Status",
          format: {
            type: "status",
            values: {
              paid: { label: "Paid", status: "success" },
              open: { label: "Open", status: "info" },
              overdue: { label: "Overdue", status: "danger" },
            },
          },
        },
        {
          field: "amount",
          label: "Amount",
          format: { type: "currency", currency: "USD" },
          width: 120,
        },
      ],
    };
  if (view === "logs")
    return {
      label: "Delivery logs",
      mode: "server",
      page,
      pageSize,
      // Counting every event is expensive, so only the next page is known.
      hasNext: page * pageSize < logs.length,
      pageHref: { href },
      rows: pageOf(logs, page, pageSize).map((row) => ({
        ...row,
        url: href + "?record=" + row.id,
      })),
      rowKey: "id",
      rowHref: "url",
      columns: [
        {
          field: "time",
          label: "Time",
          format: { type: "date-time" },
          width: 210,
        },
        { field: "endpoint", label: "Endpoint", format: { type: "code" } },
        {
          field: "status",
          label: "Status",
          format: {
            type: "status",
            values: {
              200: { label: "Delivered", status: "success" },
              500: { label: "Failed", status: "danger" },
            },
          },
        },
        {
          field: "duration",
          label: "Duration",
          format: { type: "number", unit: "millisecond" },
          width: 110,
        },
      ],
    };
  return {
    label: "Audit records",
    mode: "unpaged",
    total: 1204,
    rows: auditRecords,
    rowKey: "id",
    columns: [
      {
        field: "time",
        label: "Time",
        format: { type: "date-time" },
        width: 210,
      },
      { field: "actor", label: "Actor", width: 180 },
      { field: "action", label: "Action", format: { type: "code" } },
      {
        field: "mfa",
        label: "MFA",
        format: { type: "boolean", trueLabel: "Verified", falseLabel: "None" },
        width: 100,
      },
    ],
  };
}

export const roleCookie = "demo-role";
/** Stands in for the authorization check of a real application. */
export const canExportAudit = (role: string | undefined) => role === "auditor";
