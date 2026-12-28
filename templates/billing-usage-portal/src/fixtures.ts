import { formatNumber } from "./shell/format";
import { random } from "./shell/sample";
import type {
  Account,
  Budget,
  CostEntry,
  Costs,
  Invoice,
  Invoices,
  Period,
  QuotaIncrease,
  Usage,
} from "./types";

const day = 86_400_000;
const now = Date.now();

/** The accounts the sample session can open. The first one is the default. */
export const accounts: Account[] = [
  { id: "acme-us", label: "Acme Inc.", currency: "USD" },
  { id: "acme-de", label: "Acme GmbH", currency: "EUR" },
  { id: "acme-jp", label: "Acme KK", currency: "JPY" },
];

/** Major units in a US dollar, and the tax, of the sample accounts. */
const rates: Record<string, { value: number; tax: number; taxLabel: string }> = {
  USD: { value: 1, tax: 0.08, taxLabel: "Sales tax (8%)" },
  EUR: { value: 0.9, tax: 0.19, taxLabel: "VAT (19%)" },
  JPY: { value: 150, tax: 0.1, taxLabel: "Consumption tax (10%)" },
};

/** Rounds to the minor unit: cents, or whole yen. */
const rounded = (value: number, currency: string) => {
  const digits = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits;
  return Number(value.toFixed(digits));
};
const sum = (values: number[], currency: string) =>
  rounded(
    values.reduce((total, value) => total + value, 0),
    currency,
  );

const monthStart = (offset: number) => {
  const date = new Date(now);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1);
};
const monthOf = (offset: number): Period => {
  const start = new Date(monthStart(offset));
  return {
    id: start.toISOString().slice(0, 7),
    label: new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(start),
  };
};
/** This month and the two before it. */
const offsets = [0, -1, -2];

const services = [
  { name: "Compute", daily: 64 },
  { name: "Database", daily: 41 },
  { name: "Storage", daily: 17 },
  { name: "Network", daily: 12 },
  { name: "Monitoring", daily: 6 },
];
const places = [
  { region: "us-east-1", project: "Storefront", share: 0.5 },
  { region: "eu-central-1", project: "Storefront", share: 0.2 },
  { region: "us-east-1", project: "Payments", share: 0.3 },
];

/** The costs of one month so far. The same month always has the same ones. */
function monthEntries({ id, currency }: Account, offset: number): CostEntry[] {
  const { value } = rates[currency];
  const start = monthStart(offset);
  const { next } = random(start / day + id.charCodeAt(5) * 97);
  const entries: CostEntry[] = [];
  const end = Math.min(monthStart(offset + 1), Math.floor(now / day) * day);
  for (let time = start; time < end; time += day)
    for (const service of services)
      for (const { region, project, share } of places)
        entries.push({
          time,
          amount: rounded(
            service.daily * share * value * (0.85 + next() * 0.3),
            currency,
          ),
          dimensions: { service: service.name, region, project },
          // The last days can still change.
          estimated: time >= now - 4 * day,
        });
  if (end > start)
    entries.push({
      time: start,
      amount: rounded(-180 * value, currency),
      credit: true,
      dimensions: {
        service: "Compute",
        region: "us-east-1",
        project: "Storefront",
      },
    });
  return entries;
}

export function costs(account: Account, period: string): Costs {
  const offset = offsets.find((value) => monthOf(value).id === period) ?? 0;
  const end = monthStart(offset + 1);
  return {
    periods: offsets.map(monthOf),
    period: monthOf(offset).id,
    range: {
      start: monthStart(offset),
      end,
      zone: "UTC",
      comparison: { start: monthStart(offset - 1), end: monthStart(offset) },
    },
    completeThrough: Math.min(end, Math.floor(now / day) * day),
    entries: [
      ...monthEntries(account, offset - 1),
      ...monthEntries(account, offset),
    ],
  };
}

/** Requests for this scope fail. */
export const fullScope = "vcpu-ap-northeast-1";

export function usage({ id }: Account): Omit<Usage, "requests"> {
  const { next } = random(id.charCodeAt(5) * 31);
  const use = (limit: number, share: number) =>
    Math.round(limit * (share + next() * 0.02));
  const monthly = {
    resetPeriod: "month",
    resetsAt: monthStart(1),
  } as const;
  return {
    quotas: [
      {
        id: "requests",
        label: "API requests",
        used: use(50_000_000, 0.93),
        limit: 50_000_000,
        unit: "requests",
        ...monthly,
      },
      {
        id: "build",
        label: "Build minutes",
        used: use(6_000, 1.04),
        limit: 6_000,
        unit: "minutes",
        ...monthly,
      },
      {
        id: "storage",
        label: "Object storage",
        used: use(20_000, 0.58),
        limit: 20_000,
        unit: "GB",
      },
      {
        id: "egress",
        label: "Data transfer",
        used: use(9_000, 0.7),
        limit: "unlimited",
        unit: "GB",
        ...monthly,
      },
    ],
    scopes: [
      {
        id: "vcpu-us-east-1",
        label: "vCPU in us-east-1",
        used: use(400, 0.86),
        limit: 400,
        unit: "vCPU",
        adjustable: true,
        maximum: 2_000,
      },
      {
        id: "vcpu-eu-central-1",
        label: "vCPU in eu-central-1",
        used: use(200, 0.42),
        limit: 200,
        unit: "vCPU",
        adjustable: true,
        maximum: 1_000,
      },
      {
        id: fullScope,
        label: "vCPU in ap-northeast-1",
        used: use(80, 0.6),
        limit: 80,
        unit: "vCPU",
        adjustable: true,
        maximum: 400,
      },
    ],
  };
}

export const quotaRequests: QuotaIncrease[] = [
  {
    id: "inc_2",
    scopeId: "vcpu-us-east-1",
    desiredLimit: 3_000,
    status: "rejected",
    note: "Ask for 2,000 or less, or talk to your account team.",
  },
  {
    id: "inc_1",
    scopeId: "vcpu-us-east-1",
    desiredLimit: 400,
    status: "approved",
  },
];

/** Before credits, so that a discount does not hide the usage. */
export function budgets(account: Account): Budget[] {
  const { currency } = account;
  const total = (offset: number, service?: string) =>
    sum(
      monthEntries(account, offset)
        .filter(
          ({ credit, dimensions }) =>
            !credit && (!service || dimensions.service === service),
        )
        .map(({ amount }) => amount),
      currency,
    );
  const period = { start: monthStart(0), end: monthStart(1) };
  const passed = Math.floor(now / day) * day - period.start;
  /** Two leading digits, like a limit that a person chose. */
  const round = (value: number) => Number(value.toPrecision(2));
  const budget = (
    id: string,
    name: string,
    share: number,
    service?: string,
  ): Budget => {
    const actual = total(0, service);
    const before = total(-1, service);
    return {
      id,
      name,
      limit: round(before * share),
      actual,
      projected: passed
        ? rounded((actual / passed) * (period.end - period.start), currency)
        : before,
      period,
      rule: {
        thresholdPercent: 80,
        recipients: ["finance@acme.example"],
        delivery: "immediate",
      },
    };
  };
  return [
    budget("all", "All services", 1.25),
    budget("compute", "Compute", 0.8, "Compute"),
    budget("database", "Database", 1.4, "Database"),
  ];
}

const invoiceId = (account: Account, offset: number) =>
  `INV-${monthOf(offset).id}-${account.id.slice(5).toUpperCase()}`;
/** The statement of the oldest invoice is no longer there. */
const oldest = -4;

/** The charges are the costs of the month, so both pages agree. */
function invoice(account: Account, offset: number): Invoice {
  const { currency } = account;
  const { tax, taxLabel } = rates[currency];
  const entries = monthEntries(account, offset);
  const amounts = (service: string) =>
    entries
      .filter((entry) => !entry.credit && entry.dimensions.service === service)
      .map(({ amount }) => amount);
  const lines: Invoice["lines"][number][] = [
    ...services.map(({ name }) => ({
      id: name,
      label: name,
      amount: sum(amounts(name), currency),
      kind: "charge" as const,
    })),
    {
      id: "commitment",
      label: "Commitment discount",
      amount: sum(
        entries.filter(({ credit }) => credit).map(({ amount }) => amount),
        currency,
      ),
      kind: "credit",
    },
  ];
  const net = sum(
    lines.map(({ amount }) => amount),
    currency,
  );
  lines.push({
    id: "tax",
    label: taxLabel,
    amount: rounded(net * tax, currency),
    kind: "tax",
  });
  return {
    id: invoiceId(account, offset),
    period: monthOf(offset).id,
    currency,
    total: sum(
      lines.map(({ amount }) => amount),
      currency,
    ),
    lines,
    documentAvailable: true,
  };
}

/** The marketplace bills in US dollars, whatever the currency of the account. */
const marketplace = (account: Account): Invoice => ({
  id: `MKT-${monthOf(-1).id}-${account.id.slice(5).toUpperCase()}`,
  period: monthOf(-1).id,
  currency: "USD",
  total: 249,
  lines: [
    {
      id: "scanner",
      label: "Vulnerability scanner",
      amount: 249,
      kind: "charge",
    },
  ],
  documentAvailable: false,
});

export function invoices(account: Account): Invoices {
  const past = [-1, -2, -3, oldest];
  return {
    periods: past.map(monthOf),
    invoices: [
      invoice(account, -1),
      marketplace(account),
      ...past.slice(1).map((offset) => invoice(account, offset)),
    ],
  };
}

/** A text file here. Return the PDF of your billing service instead. */
export function statement(id: string) {
  const found = accounts
    .flatMap((account) => invoices(account).invoices)
    .find((item) => item.id === id);
  if (!found || found.period === monthOf(oldest).id)
    throw new Error("The statement was moved to the archive.");
  const money = (value: number) =>
    formatNumber(value, { style: "currency", currency: found.currency });
  const text = [
    "Invoice " + id,
    ...found.lines.map(({ label, amount }) => `${label}: ${money(amount)}`),
    "Total: " + money(found.total),
  ].join("\n");
  return {
    name: id + ".txt",
    content: new Blob([text], { type: "text/plain" }),
  };
}
