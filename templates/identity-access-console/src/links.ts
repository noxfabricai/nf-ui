/** A link to a page of the console, without the filters of the current one. */
export function pageHref(search: string, page: Record<string, string>) {
  const params = new URLSearchParams(page);
  const source = new URLSearchParams(search).get("source");
  if (source) params.set("source", source);
  return "?" + params;
}
