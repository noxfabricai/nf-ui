"use client";
import { useSyncExternalStore } from "react";
import type { LinkComponentProps } from "@noxfabric/ui";

/*
 * The state of the page lives in the query string, so every view can be
 * shared, reloaded and reached with Back. It uses the browser's history, which
 * works in Vite and in both Next.js routers.
 */
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

/** The query string. It is empty on the server and while the page hydrates. */
export const useSearch = () =>
  useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );

/** Changes the query string without loading the page again. */
export function navigate(href: string) {
  const url = new URL(href, window.location.href);
  // Removes a "?" that has nothing after it.
  if (!url.search) url.search = "";
  window.history.pushState({}, "", url);
  for (const listener of [...listeners]) listener();
}

/** A link to the same page with some parameters changed or removed. */
export function hrefWith(
  search: string,
  changes: Record<string, string | number | undefined>,
) {
  const params = new URLSearchParams(search);
  for (const [name, value] of Object.entries(changes))
    if (value === undefined || value === "") params.delete(name);
    else params.set(name, String(value));
  return "?" + params;
}

/** A native link. Plain clicks change the query string in place. */
export function AppLink({ onClick, ...props }: LinkComponentProps) {
  return (
    <a
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        navigate(props.href);
      }}
    />
  );
}
