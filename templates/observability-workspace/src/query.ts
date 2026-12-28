import { decodeTimeRange, encodeTimeRange } from "@noxfabric/ui/models";
import { locale } from "./shell/format";
import { hrefWith } from "./shell/url";
import type { TimeRange } from "./types";

export const hour = 60 * 60_000;

const rangeKeys = ["from", "to", "zone", "compareFrom", "compareTo"] as const;

/** The range in the URL as text. Empty when there is none or it is broken. */
export function rangeText(search: string) {
  try {
    return encodeTimeRange(decodeTimeRange(search));
  } catch {
    return "";
  }
}

/** Without a range, the link follows the last hour. */
export function rangeHref(search: string, range?: TimeRange) {
  const params = new URLSearchParams(range && encodeTimeRange(range));
  return hrefWith(
    search,
    Object.fromEntries(
      rangeKeys.map((key) => [key, params.get(key) ?? undefined]),
    ),
  );
}

/** The instant in the time zone of the range. */
export const formatInZone = (time: number, timeZone: string) =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "short",
  }).format(time);
