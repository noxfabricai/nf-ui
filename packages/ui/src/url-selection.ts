import { useEffect, useRef, useState } from "react";

/**
 * The selected ID. It comes from the host, or from a search parameter that
 * follows the history of the browser. Without either, it is local.
 */
export function useUrlSelection(
  key: string | undefined,
  selected?: string,
  /** Called when the address bar and not a call of choose changed the ID. */
  onRestore?: (id: string) => void,
) {
  const [id, setId] = useState("");
  const latest = useRef({ id, onRestore });
  useEffect(() => {
    latest.current = { id, onRestore };
  });
  useEffect(() => {
    if (!key) return;
    const restore = () => {
      const next = new URLSearchParams(location.search).get(key) || "";
      setId(next);
      if (next !== latest.current.id) latest.current.onRestore?.(next);
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [key]);
  function choose(id: string) {
    if (key) {
      const url = new URL(location.href);
      if (id) url.searchParams.set(key, id);
      else url.searchParams.delete(key);
      history.pushState(history.state, "", url);
    }
    setId(id);
  }
  return [selected ?? id, choose] as const;
}
