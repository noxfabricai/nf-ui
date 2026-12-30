/** Lets a test read what was copied. Firefox allows it in playwright.config.mjs. */
export async function allowClipboard(context) {
  if (context.browser().browserType().name() === "chromium")
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
}
