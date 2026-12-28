import {
  timeBuckets,
  type Granularity,
  type TimeBucket,
  type TimeRange,
} from "./observability.js";

/** One cost or credit. Plain data, so a server component can pass it. */
export type CostEntry = {
  /** Start of the usage, in UTC epoch milliseconds. */
  time: number;
  /** Major units of the currency, such as dollars. Credits are negative. */
  amount: number;
  /** Values by dimension ID, such as { service: "Compute" }. */
  dimensions: Record<string, string>;
  /** Marks a credit. A negative amount is a credit without it. */
  credit?: boolean;
  /** Marks an amount that can still change before it is billed. */
  estimated?: boolean;
};
export type CostView = {
  /** ID of the dimension that names the groups. */
  groupBy: string;
  /** Selected value by dimension ID. Leave a dimension out to include all. */
  filters: Record<string, string>;
  /** Compares with the comparison period of the range. */
  compare: boolean;
};
export type CostTotal = {
  charges: number;
  /** Zero or negative. */
  credits: number;
  /** Charges and credits together. */
  net: number;
  /** The part of net that is estimated. */
  estimated: number;
  hasEstimate: boolean;
};
export type CostGroup = {
  /** Value of the dimension, or an empty string when an entry has none. */
  id: string;
  current: CostTotal;
  /** Null without a comparison. */
  previous: CostTotal | null;
};
/** One row for each group and bucket that has entries. */
export type CostRow = CostTotal & {
  period: "current" | "comparison";
  group: string;
  start: number;
  end: number;
  partial: boolean;
};
export type CostSummary = {
  /** Highest net cost first. */
  groups: CostGroup[];
  total: CostGroup;
  rows: CostRow[];
};
export type CostQuery = {
  range: TimeRange;
  view: CostView;
  granularity: Granularity;
  /** Time up to which costs have arrived. Later buckets are partial. */
  completeThrough?: number;
};

const empty = (): CostTotal => ({
  charges: 0,
  credits: 0,
  net: 0,
  estimated: 0,
  hasEstimate: false,
});
function add(total: CostTotal, entry: CostEntry) {
  if (entry.credit || entry.amount < 0) total.credits += entry.amount;
  else total.charges += entry.amount;
  total.net += entry.amount;
  if (entry.estimated) {
    total.estimated += entry.amount;
    total.hasEstimate = true;
  }
}
/** Drops the noise of adding decimals, such as 0.1 + 0.2. */
const clean = (value: number) => Math.round(value * 1e8) / 1e8 + 0;
const finish = <T extends CostTotal>(total: T): T => ({
  ...total,
  charges: clean(total.charges),
  credits: clean(total.credits),
  net: clean(total.net),
  estimated: clean(total.estimated),
});
/** Value of a dimension, or an empty string. */
export const costValue = (entry: CostEntry, dimension: string) =>
  Object.prototype.hasOwnProperty.call(entry.dimensions, dimension)
    ? entry.dimensions[dimension]
    : "";
export const matchCost = (entry: CostEntry, filters: CostView["filters"]) =>
  Object.entries(filters).every(
    ([dimension, value]) => !value || costValue(entry, dimension) === value,
  );

/**
 * Adds up costs by group and by bucket. Entries outside both periods, and ones
 * without a finite amount, are left out.
 */
export function summarizeCosts(
  entries: readonly CostEntry[],
  { range, view, granularity, completeThrough = Infinity }: CostQuery,
): CostSummary {
  const comparison = view.compare ? range.comparison : undefined;
  const newGroup = (id: string): CostGroup => ({
    id,
    current: empty(),
    previous: comparison ? empty() : null,
  });
  const groups = new Map<string, CostGroup>();
  const total = newGroup("");
  const rows: CostRow[] = [];
  const periods = [
    { period: "current" as const, window: range },
    ...(comparison
      ? [{ period: "comparison" as const, window: comparison }]
      : []),
  ];
  for (const { period, window } of periods) {
    const buckets = timeBuckets(window, granularity, range.zone);
    const cells = new Map<string, CostRow>();
    const find = (time: number) => {
      let low = 0,
        high = buckets.length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (buckets[middle].end <= time) low = middle + 1;
        else high = middle;
      }
      return low;
    };
    const isPartial = (bucket: TimeBucket) =>
      bucket.partial || bucket.end > completeThrough;
    for (const entry of entries) {
      if (
        !Number.isFinite(entry.amount) ||
        !(entry.time >= window.start && entry.time < window.end) ||
        !matchCost(entry, view.filters)
      )
        continue;
      const id = costValue(entry, view.groupBy);
      if (!groups.has(id)) groups.set(id, newGroup(id));
      const side = period === "current" ? "current" : "previous";
      add(groups.get(id)![side]!, entry);
      add(total[side]!, entry);
      const index = find(entry.time),
        key = index + " " + id;
      if (!cells.has(key))
        cells.set(key, {
          period,
          group: id,
          start: buckets[index].start,
          end: buckets[index].end,
          partial: isPartial(buckets[index]),
          ...empty(),
        });
      add(cells.get(key)!, entry);
    }
    rows.push(
      ...[...cells.values()]
        .map(finish)
        .sort((a, b) => a.start - b.start || (a.group < b.group ? -1 : 1)),
    );
  }
  const close = (group: CostGroup): CostGroup => ({
    ...group,
    current: finish(group.current),
    previous: group.previous && finish(group.previous),
  });
  return {
    groups: [...groups.values()]
      .map(close)
      .sort((a, b) => b.current.net - a.current.net || (a.id < b.id ? -1 : 1)),
    total: close(total),
    rows,
  };
}

const csvCell = (value: string | number | boolean) => {
  // Spreadsheets run text that starts like a formula, so it gets a quote mark.
  const text =
    typeof value === "string" && /^[=+\-@\t\r]/.test(value)
      ? "'" + value
      : String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
};
/**
 * The rows as CSV, with unformatted amounts and UTC times. The headers are
 * stable identifiers and are not translated.
 */
export function costCsv(rows: readonly CostRow[], currency: string) {
  return [
    "period,start,end,group,currency,charges,credits,net,estimated,has_estimate,partial",
    ...rows.map((row) =>
      [
        row.period,
        new Date(row.start).toISOString(),
        new Date(row.end).toISOString(),
        row.group,
        currency,
        row.charges,
        row.credits,
        row.net,
        row.estimated,
        row.hasEstimate,
        row.partial,
      ]
        .map(csvCell)
        .join(","),
    ),
  ].join("\r\n");
}
