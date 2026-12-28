import type { ReactNode } from "react";
import type { FieldColumn } from "@noxfabric/ui";
import type { Fields } from "@noxfabric/ui/models";

/** Describes one kind of record. The explorer knows nothing else about it. */
export type Collection<T> = {
  /** Plural, such as "Email logs". */
  label: string;
  description: string;
  /** Unique and stable. It is part of the links to a record. */
  getId: (record: T) => string;
  /** The first column stays when people hide the others. */
  columns: (FieldColumn<T> & { field: string })[];
  /** What the filter can read, such as status:bounced or attempts>1. */
  filterFields: Fields;
  filterHint: string;
  defaultSort: { field: string; ascending: boolean };
  /** Run on each selected record by adapter.runAction. */
  actions: { id: string; label: string }[];
  /** The panel beside the table. */
  renderDetail: (record: T) => ReactNode;
};

/** The sample record. Replace it with your own. */
export type EmailLog = {
  id: string;
  recipient: string;
  domain: string;
  subject: string;
  status: "delivered" | "bounced" | "deferred" | "failed" | "queued";
  attempts: number;
  /** ISO instant. Keep instants in UTC and format them for people. */
  sentAt: string;
  reason?: string;
  payload: Record<string, unknown>;
};
