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
    throw Error("Enter a valid address or CIDR.");
  const family = address.includes(":") ? 6 : 4;
  const bits = family === 4 ? 32 : 128;
  const prefix = suffix === undefined ? bits : Number(suffix);
  if (prefix > bits) throw Error("Prefix is out of range.");
  let parts: number[];
  if (family === 4) {
    if (!/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(address))
      throw Error("Enter four IPv4 octets.");
    parts = address.split(".").map(Number);
    if (parts.some((part) => part > 255))
      throw Error("IPv4 octets must be between 0 and 255.");
  } else {
    if (!/^[\da-f:.]+$/i.test(address))
      throw Error("Enter a valid IPv6 address.");
    let canonical: string;
    try {
      canonical = new URL("http://[" + address + "]/").hostname.slice(1, -1);
    } catch {
      throw Error("Enter a valid IPv6 address.");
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
  const whole = parts.reduce((n, p) => (n << BigInt(width)) | BigInt(p), 0n);
  const hostBits = BigInt(bits - prefix);
  const start = (whole >> hostBits) << hostBits;
  const end = start + (1n << hostBits) - 1n;
  const blocks = parts.map((_, i) =>
    Number(
      (start >> BigInt(bits - width * (i + 1))) & ((1n << BigInt(width)) - 1n),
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
export function reviewNetworks(values: string[]) {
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
    if (seen.has(range.cidr)) issues.push("Duplicate range · " + range.cidr);
    else if (farthest?.family === range.family && range.start <= farthest.end)
      issues.push(
        "Overlapping ranges · " + farthest.cidr + " and " + range.cidr,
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
