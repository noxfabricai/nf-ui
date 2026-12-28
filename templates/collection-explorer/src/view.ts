import {
  decodeView,
  encodeView,
  parseFilter,
  type CollectionView,
  type StorageAdapter,
} from "@noxfabric/ui/models";
import type { Collection } from "./types";

/** The view people get without any parameters. */
export const defaultView = <T>({
  columns,
  defaultSort,
}: Collection<T>): CollectionView => ({
  query: "",
  sort: defaultSort.field,
  ascending: defaultSort.ascending,
  page: 1,
  columns: columns.map((column) => column.field),
});

/** Reads the URL. Values that are missing or unknown get their default. */
export function readView<T>(search: string, collection: Collection<T>) {
  const view = decodeView(search, defaultView(collection));
  const first = collection.columns[0].field;
  return view.columns.includes(first)
    ? view
    : { ...view, columns: [first, ...view.columns] };
}

/** The URL of a view, without the values that are defaults. */
export function viewHref<T>(
  view: CollectionView,
  collection: Collection<T>,
  { source, record }: { source?: string | null; record?: string } = {},
) {
  const defaults = new URLSearchParams(encodeView(defaultView(collection)));
  const params = new URLSearchParams(encodeView(view));
  for (const [name, value] of defaults)
    if (params.get(name) === value) params.delete(name);
  if (source) params.set("source", source);
  if (record) params.set("record", record);
  return "?" + params;
}

/** Why the filter cannot be read, or undefined when it can. */
export function filterProblem<T>(query: string, collection: Collection<T>) {
  try {
    parseFilter(query, collection.filterFields);
  } catch (error) {
    return error instanceof Error ? error.message : "Check the filter.";
  }
}

/** The views everyone starts with, by name. People can change their copy. */
export const starterViews = (views: Record<string, CollectionView>) =>
  JSON.stringify(
    Object.fromEntries(
      Object.entries(views).map(([name, view]) => [name, encodeView(view)]),
    ),
  );

/**
 * Keeps saved views in this browser. Pass your own StorageAdapter to share them
 * between devices. It throws when storage is blocked, which SavedViews shows.
 */
export const browserStorage = (initial: string): StorageAdapter => ({
  getItem: (key) => window.localStorage.getItem(key) ?? initial,
  setItem: (key, value) => window.localStorage.setItem(key, value),
});
