import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
import type {
  Account,
  Budget,
  BudgetRule,
  Costs,
  Invoices,
  QuotaIncrease,
  Usage,
} from "./types";

type Options = { signal?: AbortSignal };

/**
 * The boundary between the portal and your backend. Each page calls one
 * method, so a service that fails leaves the others working.
 *
 * - Check on the server that the session can see the account. The browser can
 *   ask for any of them.
 * - Send amounts in major units of the currency, rounded as they are billed.
 * - Forward `signal` to fetch, so a new account cancels the reads of the old
 *   one.
 * - Throw an Error to show its message, with a way to try again.
 */
export type BillingAdapter = {
  /**
   * The costs of a month and of the one before it. The latest month when
   * `period` is empty or unknown. Null when the account has no costs.
   */
  getCosts(
    params: { account: Account; period: string },
    options?: Options,
  ): Promise<Costs | null>;
  getUsage(params: { account: Account }, options?: Options): Promise<Usage>;
  /** Resolves when the request was sent. The limit stays until it is approved. */
  requestIncrease(request: {
    account: Account;
    scopeId: string;
    desiredLimit: number;
  }): Promise<void>;
  listBudgets(params: { account: Account }, options?: Options): Promise<Budget[]>;
  /** Check the recipients on the server, which also sends the alerts. */
  saveBudgetRule(change: {
    account: Account;
    budgetId: string;
    rule: BudgetRule;
  }): Promise<void>;
  /** Newest first. An invoice can have another currency than the account. */
  listInvoices(params: { account: Account }, options?: Options): Promise<Invoices>;
  /** The statement as a file. Check the permission again. */
  downloadInvoice(id: string): Promise<{ name: string; content: Blob }>;
};

/** Sample data in the memory of the page. A reload undoes the changes. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): BillingAdapter {
  const isEmpty = source === "empty";
  const rules = new Map<string, BudgetRule>();
  const requests = new Map<string, QuotaIncrease[]>();
  const request = async (service: string, signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error(`The ${service} service could not be reached.`);
  };
  const requestsOf = ({ id }: Account) =>
    requests.get(id) ?? fixtures.quotaRequests;
  return {
    async getCosts({ account, period }, options) {
      await request("cost", options?.signal);
      return isEmpty ? null : fixtures.costs(account, period);
    },
    async getUsage({ account }, options) {
      await request("usage", options?.signal);
      return isEmpty
        ? { quotas: [], scopes: [], requests: [] }
        : { ...fixtures.usage(account), requests: requestsOf(account) };
    },
    async requestIncrease({ account, scopeId, desiredLimit }) {
      await request("quota");
      if (scopeId === fixtures.fullScope)
        throw new Error("This region has no capacity left.");
      const known = requestsOf(account);
      requests.set(account.id, [
        {
          id: "inc_" + (known.length + 1),
          scopeId,
          desiredLimit,
          status: "pending",
        },
        ...known,
      ]);
    },
    async listBudgets({ account }, options) {
      await request("budget", options?.signal);
      return isEmpty
        ? []
        : fixtures.budgets(account).map((budget) => ({
            ...budget,
            rule: rules.get(account.id + budget.id) ?? budget.rule,
          }));
    },
    async saveBudgetRule({ account, budgetId, rule }) {
      await request("budget");
      const stranger = rule.recipients.find(
        (address) => !address.endsWith("@acme.example"),
      );
      if (stranger)
        throw new Error(`${stranger} is not a member of this organization.`);
      rules.set(account.id + budgetId, rule);
    },
    async listInvoices({ account }, options) {
      await request("invoice", options?.signal);
      return isEmpty
        ? { periods: [], invoices: [] }
        : fixtures.invoices(account);
    },
    async downloadInvoice(id) {
      await request("invoice");
      return fixtures.statement(id);
    },
  };
}
