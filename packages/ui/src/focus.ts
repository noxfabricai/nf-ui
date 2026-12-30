let stopKeeping = () => {};

/**
 * Runs work that disables or removes the control in use. Browsers drop the
 * focus then, so it moves to the control that `next` returns, unless the focus
 * was elsewhere or people moved it in the meantime.
 */
export async function keepFocus(
  root: HTMLElement | null,
  work: () => Promise<void>,
  next: () => HTMLElement | null | undefined,
) {
  stopKeeping();
  const held = !!root?.contains(document.activeElement);
  await work();
  if (!held) return;
  let frame = 0;
  function check() {
    frame = 0;
    const active = document.activeElement;
    if (!active || active === document.body || active.matches(":disabled"))
      next()?.focus();
    else if (!root!.contains(active)) stop();
  }
  /** Two frames later, the browser has dropped a stale focus. */
  function schedule() {
    frame ||= requestAnimationFrame(() => {
      frame = requestAnimationFrame(check);
    });
  }
  // The new state can reach the page at any time after the work, for example
  // from an effect or from the host. So every change is checked until people
  // move the focus.
  const changes = new MutationObserver(schedule);
  function stop() {
    changes.disconnect();
    cancelAnimationFrame(frame);
    document.removeEventListener("pointerdown", stop, true);
    document.removeEventListener("keydown", stopOnTab, true);
  }
  function stopOnTab(event: KeyboardEvent) {
    if (event.key === "Tab") stop();
  }
  stopKeeping();
  stopKeeping = stop;
  changes.observe(document, {
    attributes: true,
    childList: true,
    subtree: true,
  });
  document.addEventListener("pointerdown", stop, true);
  document.addEventListener("keydown", stopOnTab, true);
  schedule();
}
