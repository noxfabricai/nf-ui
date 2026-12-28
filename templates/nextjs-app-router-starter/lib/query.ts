import { regions } from "./types";

/** The sample data to show. "empty" and "error" make those states reachable. */
export const sources = ["synthetic", "empty", "error"] as const;
export type Source = (typeof sources)[number];

/** The state of the list. It lives in the URL, so every view can be shared. */
export type ResourceQuery = {
  search: string;
  region: string;
  page: number;
  source: Source;
};

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads the URL. Values that are missing or unknown get their default. */
export function readQuery(params: SearchParams): ResourceQuery {
  const text = (name: string) => {
    const value = params[name];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const oneOf = <T extends string>(values: readonly T[], name: string) =>
    values.find((value) => value === text(name));
  const page = Number(text("page"));
  return {
    search: text("search").slice(0, 100),
    region: oneOf(regions, "region") ?? "",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    source: oneOf(sources, "source") ?? "synthetic",
  };
}

/** The URL of a list view, without the values that are defaults. */
export function resourcesHref(query: Partial<ResourceQuery>): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.region) params.set("region", query.region);
  if (query.source && query.source !== "synthetic")
    params.set("source", query.source);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  return params.size ? `/?${params}` : "/";
}
