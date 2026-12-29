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
  const held = !!root?.contains(document.activeElement);
  await work();
  if (!held) return;
  // The new state is on the page, and the browser has dropped a stale focus.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body) next()?.focus();
    }),
  );
}
