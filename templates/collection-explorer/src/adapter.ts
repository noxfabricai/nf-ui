import { matchFilter, parseFilter } from "@noxfabric/ui/models";
import { emailLogs } from "./fixtures";
import { emailLogCollection } from "./collection";
import { wait, type Source } from "./shell/sample";
import type { EmailLog } from "./types";

type Options = { signal?: AbortSignal };

export type ListParams = {
  /**
   * What people typed, such as "status:bounced AND attempts>1". It is valid
   * for the filterFields of the collection. parseFilter from
   * @noxfabric/ui/models turns it into a tree that a server can translate.
   */
  query: string;
  /** The field of a column. */
  sort: string;
  ascending: boolean;
  page: number;
  pageSize: number;
};

export type ListResult<T> = {
  rows: T[];
  /** Every matching record, not only the page in `rows`. */
  total: number;
  /** The page in `rows`. It is the last page when the request was past it. */
  page: number;
};

/**
 * The boundary between the explorer and your backend. The server filters,
 * sorts and pages, and it checks what the session can read and change.
 *
 * - Check the filter and sort fields on the server. They come from the URL.
 * - Forward `signal` to fetch, so a new query cancels the one before it.
 * - Throw an Error to show its message with a Retry button.
 */
export type CollectionAdapter<T> = {
  list(params: ListParams, options?: Options): Promise<ListResult<T>>;
  /** IDs of every match, for actions on more than one page. */
  listIds(params: { query: string }, options?: Options): Promise<string[]>;
  /** Null when the record does not exist. */
  get(id: string, options?: Options): Promise<T | null>;
  /** Reject to mark this one record as failed. The others still run. */
  runAction(action: string, id: string): Promise<void>;
};

/** Sample data in the memory of the page. A reload brings it back. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): CollectionAdapter<EmailLog> {
  let records = source === "empty" ? [] : emailLogs();
  const fields = emailLogCollection.filterFields;
  const request = async (signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error("The log service could not be reached.");
  };
  const find = (query: string) => {
    const filter = parseFilter(query, fields);
    return records.filter((record) => matchFilter(filter, record, fields));
  };
  return {
    async list({ query, sort, ascending, page, pageSize }, options) {
      await request(options?.signal);
      const key = sort as keyof EmailLog;
      const matches = find(query).sort((a, b) => {
        const [x, y] = [a[key] ?? "", b[key] ?? ""];
        return (x < y ? -1 : x > y ? 1 : 0) * (ascending ? 1 : -1);
      });
      const last = Math.max(1, Math.ceil(matches.length / pageSize));
      const shown = Math.min(page, last);
      return {
        rows: matches.slice((shown - 1) * pageSize, shown * pageSize),
        total: matches.length,
        page: shown,
      };
    },
    async listIds({ query }, options) {
      await request(options?.signal);
      return find(query).map((record) => record.id);
    },
    async get(id, options) {
      await request(options?.signal);
      return records.find((record) => record.id === id) ?? null;
    },
    async runAction(_action, id) {
      await request();
      const record = records.find((item) => item.id === id);
      if (!record || ["delivered", "queued"].includes(record.status))
        throw new Error("Only messages that were not delivered can be retried.");
      records = records.map((item) =>
        item === record
          ? { ...item, status: "queued", attempts: item.attempts + 1 }
          : item,
      );
    },
  };
}
