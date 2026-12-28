import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
import type {
  Activity,
  ActivityKind,
  AnnouncementDismissal,
  Metrics,
  Period,
  Quota,
  Scope,
  ServiceAnnouncement,
} from "./types";

type Options = { signal?: AbortSignal };

export type ListActivityParams = {
  scope: Scope;
  /** Every kind when it is not set. */
  kind?: ActivityKind;
  page: number;
  pageSize: number;
};

export type ListActivityResult = {
  rows: Activity[];
  /** Every matching event, not only the page in `rows`. */
  total: number;
  /** The page in `rows`. It is the last page when the request was past it. */
  page: number;
};

/**
 * The boundary between the dashboard and your backend. Each panel calls one
 * method, so a service that fails leaves the others working.
 *
 * - Check on the server that the session can read the scope. The browser can
 *   ask for any of them.
 * - Forward `signal` to fetch, so a new scope cancels the reads of the old one.
 * - Throw an Error to show its message with a Retry button.
 */
export type DashboardAdapter = {
  /** Null while the scope has no traffic to measure. */
  getMetrics(
    params: { scope: Scope; period: Period },
    options?: Options,
  ): Promise<Metrics | null>;
  listQuotas(params: { scope: Scope }, options?: Options): Promise<Quota[]>;
  /** Newest first. */
  listActivity(
    params: ListActivityParams,
    options?: Options,
  ): Promise<ListActivityResult>;
  /** Announcements for the scope, and the ones this user dismissed. */
  listAnnouncements(
    params: { scope: Scope },
    options?: Options,
  ): Promise<{
    announcements: ServiceAnnouncement[];
    dismissals: AnnouncementDismissal[];
  }>;
  dismissAnnouncement(dismissal: AnnouncementDismissal): Promise<void>;
};

/** Sample data in the memory of the page. A reload clears the dismissals. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): DashboardAdapter {
  const dismissals: AnnouncementDismissal[] = [];
  const request = async (service: string, signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error(`The ${service} service could not be reached.`);
  };
  return {
    async getMetrics({ scope, period }, options) {
      await request("metrics", options?.signal);
      return source === "empty" ? null : fixtures.metrics(scope, period);
    },
    async listQuotas({ scope }, options) {
      await request("quota", options?.signal);
      return source === "empty" ? [] : fixtures.quotas(scope);
    },
    async listActivity({ scope, kind, page, pageSize }, options) {
      await request("activity", options?.signal);
      const matches = (
        source === "empty" ? [] : fixtures.activity(scope)
      ).filter((event) => !kind || event.kind === kind);
      const last = Math.max(1, Math.ceil(matches.length / pageSize));
      const shown = Math.min(page, last);
      return {
        rows: matches.slice((shown - 1) * pageSize, shown * pageSize),
        total: matches.length,
        page: shown,
      };
    },
    async listAnnouncements({ scope }, options) {
      await request("status", options?.signal);
      return {
        announcements: source === "empty" ? [] : fixtures.announcements(scope),
        dismissals: [...dismissals],
      };
    },
    async dismissAnnouncement(dismissal) {
      await request("status");
      dismissals.push(dismissal);
    },
  };
}
