import {
  inEnglish,
  modelError,
  networkErrors,
  networkIssues,
  type Translate,
} from "./model-messages.js";

type AddressRange = {
  family: 4 | 6;
  start: bigint;
  end: bigint;
  prefix: number;
  cidr: string;
};

export function normalizeNetwork(input: string): AddressRange {
  const [address, suffix, ...extra] = input.trim().split("/");
  if (
    extra.length ||
    !address ||
    (suffix !== undefined && !/^\d+$/.test(suffix))
  )
    throw modelError(Error, networkErrors, "enterAddress");
  const family = address.includes(":") ? 6 : 4;
  const bits = family === 4 ? 32 : 128;
  const prefix = suffix === undefined ? bits : Number(suffix);
  if (prefix > bits) throw modelError(Error, networkErrors, "prefixOutOfRange");
  let parts: number[];
  if (family === 4) {
    if (!/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(address))
      throw modelError(Error, networkErrors, "ipv4Octets");
    parts = address.split(".").map(Number);
    if (parts.some((part) => part > 255))
      throw modelError(Error, networkErrors, "ipv4OctetRange");
  } else {
    if (!/^[\da-f:.]+$/i.test(address))
      throw modelError(Error, networkErrors, "enterIpv6");
    let canonical: string;
    try {
      canonical = new URL("http://[" + address + "]/").hostname.slice(1, -1);
    } catch {
      throw modelError(Error, networkErrors, "enterIpv6");
    }
    const [left, right] = canonical.split("::");
    const unpack = (part: string) =>
      part ? part.split(":").map((x) => parseInt(x, 16)) : [];
    parts = unpack(left);
    if (right !== undefined) {
      const tail = unpack(right);
      parts = [
        ...parts,
        ...Array(8 - parts.length - tail.length).fill(0),
        ...tail,
      ];
    }
  }
  const width = family === 4 ? 8 : 16;
  // Calls, not literals, so that copies compile for targets before ES2020.
  const one = BigInt(1);
  const whole = parts.reduce(
    (n, p) => (n << BigInt(width)) | BigInt(p),
    BigInt(0),
  );
  const hostBits = BigInt(bits - prefix);
  const start = (whole >> hostBits) << hostBits;
  const end = start + (one << hostBits) - one;
  const blocks = parts.map((_, i) =>
    Number(
      (start >> BigInt(bits - width * (i + 1))) & ((one << BigInt(width)) - one),
    ),
  );
  const network =
    family === 4
      ? blocks.join(".")
      : new URL(
          "http://[" + blocks.map((p) => p.toString(16)).join(":") + "]/",
        ).hostname.slice(1, -1);
  return { family, start, end, prefix, cidr: network + "/" + prefix };
}
/** Pass translate to get the issues in another language. */
export function reviewNetworks(
  values: string[],
  translate: Translate<typeof networkIssues> = inEnglish(networkIssues),
) {
  const ranges = values.map(normalizeNetwork);
  const issues: string[] = [];
  const sorted = [...ranges].sort(
    (a, b) =>
      a.family - b.family ||
      (a.start < b.start ? -1 : a.start > b.start ? 1 : 0) ||
      a.prefix - b.prefix,
  );
  let farthest: AddressRange | undefined;
  const seen = new Set<string>();
  for (const range of sorted) {
    if (seen.has(range.cidr))
      issues.push(translate("duplicateRange", { range: range.cidr }));
    else if (farthest?.family === range.family && range.start <= farthest.end)
      issues.push(
        translate("overlappingRanges", {
          first: farthest.cidr,
          second: range.cidr,
        }),
      );
    seen.add(range.cidr);
    if (farthest?.family !== range.family || range.end > farthest.end)
      farthest = range;
  }
  return {
    networks: ranges.map((r) => r.cidr),
    issues,
    unrestricted: ranges.some((r) => r.prefix === 0),
  };
}

export type AuditFilters = {
  actor: string;
  from: string;
  to: string;
  operation: string;
  resource: string;
  requestId: string;
};
const auditKeys = [
  "actor",
  "from",
  "to",
  "operation",
  "resource",
  "requestId",
] as const;
export function readAuditFilters(search: string, prefix = "audit.") {
  const params = new URLSearchParams(search);
  return Object.fromEntries(
    auditKeys.map((key) => [key, params.get(prefix + key) ?? ""]),
  ) as AuditFilters;
}
export function writeAuditFilters(
  search: string,
  filters: AuditFilters,
  prefix = "audit.",
) {
  const params = new URLSearchParams(search);
  for (const key of auditKeys) {
    if (filters[key]) params.set(prefix + key, filters[key]);
    else params.delete(prefix + key);
  }
  return params.toString();
}
