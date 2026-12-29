import { useEffect, type RefObject } from "react";

/**
 * Keeps an open panel inside the page and closes it when people press or move
 * the focus outside the root, which holds the panel and its button.
 */
export function usePopover(
  open: boolean,
  root: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    // Moves the panel back when it would pass the end of the page.
    const box = panel.current!;
    const { left, right } = box.getBoundingClientRect();
    const over = right + 8 - document.documentElement.clientWidth;
    if (over > 0)
      box.style.left = -Math.min(over, Math.max(0, left - 8)) + "px";
    function leave(event: Event) {
      if (!root.current?.contains(event.target as Node)) close();
    }
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
    };
  }, [open]);
}
