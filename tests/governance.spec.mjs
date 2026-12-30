import { expect, test } from "@playwright/test";
import { allowClipboard } from "./clipboard.mjs";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
async function preview(page, name) {
  await page.goto("/docs/reference.html#" + name);
  return page.locator("#" + name + " .preview");
}

test("policy keeps unsupported clauses in JSON and confirms wildcard grants", async ({
  page,
}) => {
  const el = await preview(page, "PolicyEditor");
  await button(el, "JSON").click();
  const source = el.getByLabel("Policy JSON");
  await source.fill(
    '{"statements":[{"effect":"allow","actions":["*"],"resources":["mail"],"condition":{"region":"east"}}],"version":2}',
  );
  await button(el, "Visual").click();
  await expect(el.getByRole("alert")).toContainText("require JSON");
  await button(el, "Apply policy").click();
  await expect(button(el, "Confirm wildcard grants")).toBeVisible();
  await button(el, "Confirm wildcard grants").click();
  await expect(source).toHaveValue(/"condition"/);
  await source.fill("{bad");
  await button(el, "Apply policy").click();
  await expect(el.getByRole("alert")).toContainText("syntax");
});

test("policy values are chips that keep typed text and point to empty fields", async ({
  page,
}) => {
  const el = await preview(page, "PolicyEditor");
  const first = el.getByRole("group", { name: "Statement 1" });
  const actions = first.getByRole("textbox", { name: "Actions" });
  await actions.fill("logs:read, logs:write,");
  await button(first, "Remove events:read").click();
  await expect(actions).toBeFocused();
  await actions.press("Backspace");
  await expect(button(first, "Remove logs:write")).toHaveCount(0);
  // Text without Enter is kept, and the click still reaches the button.
  await actions.fill("metrics:read");
  await button(el, "Add statement").click();
  await expect(button(first, "Remove metrics:read")).toBeVisible();
  const third = el.getByRole("group", { name: "Statement 3" });
  await expect(third.getByLabel("Effect")).toBeFocused();
  await button(el, "Apply policy").click();
  const empty = third.getByRole("textbox", { name: "Actions" });
  await expect(empty).toBeFocused();
  await expect(empty).toHaveAccessibleDescription(/Add at least one value/);
  await button(third, "Remove statement").click();
  await expect(
    button(el.getByRole("group", { name: "Statement 2" }), "Remove statement"),
  ).toBeFocused();
  await button(el, "Apply policy").click();
  await button(el, "JSON").click();
  await expect(el.getByLabel("Policy JSON")).toHaveValue(
    /"events:replay",\s+"logs:read",\s+"metrics:read"/,
  );
});

test("scopes are grouped, described and selected together", async ({ page }) => {
  const el = await preview(page, "ScopePicker");
  const all = el.getByRole("checkbox", { name: "Select all" });
  await expect(el).toContainText("1 of 4 selected");
  await expect(all).toBeChecked({ indeterminate: true });
  await expect(
    el
      .getByRole("group", { name: "Endpoints" })
      .getByRole("checkbox", { name: "Read endpoints" }),
  ).toHaveAccessibleDescription("List endpoints and their health.");
  await all.press("Space");
  await expect(el).toContainText("4 of 4 selected");
  await all.press("Space");
  await expect(el).toContainText("0 of 4 selected");
});

test("allowlist normalizes prefixes and blocks overlaps before confirmation", async ({
  page,
}) => {
  const el = await preview(page, "NetworkAllowlistEditor");
  const ranges = el.getByLabel("Network ranges");
  await ranges.fill("192.0.2.5/24\n192.0.2.0/25");
  await button(el, "Preview ranges").click();
  await expect(el.getByRole("alert")).toContainText("Overlapping");
  await expect(button(el, "Confirm allowlist")).toBeDisabled();
  await ranges.fill("192.0.2.0/24\n300.1.1.1\n10.0.0.0/99");
  await button(el, "Preview ranges").click();
  await expect(ranges).toHaveAccessibleDescription(
    /Line 2 · IPv4 octets must be.*Line 3 · Prefix is out of range/,
  );
  const list = el.getByRole("list", { name: "IPv4 and IPv6 ranges" });
  await expect(list.getByRole("listitem")).toHaveText([
    "192.0.2.0/24Unchanged",
    /^300\.1\.1\.1.*Error$/,
    /^10\.0\.0\.0\/99.*Error$/,
    "2001:db8::/48Removed",
  ]);
  await expect(button(el, "Confirm allowlist")).toBeDisabled();
  await ranges.fill("2001:0db8::42/64\n0.0.0.0/0");
  await button(el, "Preview ranges").click();
  await expect(el.getByRole("alert")).toContainText("Unrestricted");
  await expect(el).toContainText("2001:db8::/64");
  await button(el, "Confirm allowlist").click();
  await expect(ranges).toHaveValue(/2001:db8::\/64/);
});

test("audit filters keep text that is typed while the page starts", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium can slow down the CPU");
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const el = await preview(page, "AuditLogExplorer");
  const actor = el.getByLabel("Actor", { exact: true });
  await actor.fill("Avery");
  await page.waitForTimeout(500);
  await expect(actor).toHaveValue("Avery");
});

test("audit filters are shareable and no export is offered without permission", async ({
  page,
}) => {
  const el = await preview(page, "AuditLogExplorer");
  await el.getByLabel("Actor", { exact: true }).fill("Avery");
  await button(el, "Apply filters").click();
  await expect(page).toHaveURL(/audit.actor=Avery/);
  await page.reload();
  await expect(el.locator("[aria-live]")).toHaveText("1 matching event");
  await expect(button(el, "Export audit events")).toHaveCount(0);
  await button(el, "Inspect req_role").click();
  await expect(
    el.getByRole("region", { name: "Audit event details" }),
  ).toContainText("192.0.2.10");
  await button(el, "Close details").click();
  await expect(button(el, "Inspect req_role")).toBeFocused();
  await expect(button(el, "Inspect req_role")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await el.getByLabel("Actor", { exact: true }).fill("Nobody");
  await page.keyboard.press("Enter");
  await expect(el).toContainText("No matching events");
  await button(el, "Clear filters").click();
  await expect(el.getByRole("row")).toHaveCount(5);
});

test("credentials reveal on demand and remove plaintext on dismissal", async ({
  page,
}) => {
  let el = await preview(page, "ApiKeyManager");
  await button(el, "Rotate Mail worker").click();
  await button(el, "Confirm rotate").click();
  await expect(el.getByRole("dialog")).toContainText("nf_demo_rotated_value");
  await button(el, "Dismiss value").click();
  await expect(el).not.toContainText("nf_demo_rotated_value");
  await button(el, "Revoke Mail worker").click();
  await button(el, "Confirm revoke").click();
  await expect(button(el, "Rotate Mail worker")).toBeDisabled();
  el = await preview(page, "SecretManager");
  await expect(el).not.toContainText("nf_demo_secret");
  await button(el, "Reveal v3").click();
  const row = el.getByRole("row", { name: /^v3/ });
  await expect(row).toContainText("nf_demo_secret_v3");
  await expect(button(row, "Hide value")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(el).not.toContainText("nf_demo_secret");
  await expect(button(el, "Reveal v3")).toBeFocused();
  // Only one value is on the page at a time.
  await button(el, "Reveal v3").click();
  await button(el, "Reveal v2").click();
  await expect(el).toContainText("nf_demo_secret_v2");
  await expect(el).not.toContainText("nf_demo_secret_v3");
  await allowClipboard(page.context());
  await button(el, "Copy value").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "nf_demo_secret_v2",
  );
  await button(el, "Hide value").click();
  await expect(button(el, "Reveal v2")).toBeFocused();
});

test("row actions of keys stay in view on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const el = await preview(page, "ApiKeyManager");
  const table = await el.locator(".nf-overflow").boundingBox();
  for (const name of ["Rotate Mail worker", "Revoke Mail worker"]) {
    const box = await button(el, name).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(table.x);
    expect(box.x + box.width).toBeLessThanOrEqual(table.x + table.width);
  }
});

test("approval requires a reason and refreshes stale decisions", async ({
  page,
}) => {
  const el = await preview(page, "ApprovalPanel");
  await expect(button(el, "Approve")).toBeDisabled();
  await expect(el.getByLabel("Decision reason")).toHaveAccessibleDescription(
    "Enter a reason to approve or reject.",
  );
  await expect(
    el.getByRole("list", { name: "Decision history" }),
  ).toContainText("Dec 27, 2026, 08:00 UTC");
  await el.getByLabel("Decision reason").fill("Reviewed scope");
  await button(el, "Approve").click();
  await expect(el.getByRole("alert")).toContainText("Refresh");
  await expect(button(el, "Refresh request")).toBeFocused();
  await button(el, "Refresh request").click();
  await expect(el.getByLabel("Decision reason")).toBeFocused();
  await expect(el.getByText("r2", { exact: true })).toBeVisible();
  await el.getByLabel("Decision reason").fill("Reviewed latest revision");
  await button(el, "Approve").click();
  await expect(el).toContainText("2 / 2");
  await expect(el).toContainText("Reviewed latest revision");
});

test("desktop outline follows the current group, navigates anchors and hides on mobile", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/docs/reference.html#RoleEditor");
  const outline = page.locator(".layout > .nf-page-outline");
  await expect(outline).toBeVisible();
  await expect(
    outline.getByRole("link", { name: "RoleEditor", exact: true }),
  ).toHaveAttribute("aria-current", "location");
  const props = outline.getByRole("link", { name: "Props", exact: true });
  await props.click();
  await expect(page).toHaveURL(/#RoleEditor-props$/);
  await expect(props).toHaveAttribute("aria-current", "location");
  expect(
    await page
      .locator("#RoleEditor-props")
      .evaluate((el) => el.getBoundingClientRect().top),
  ).toBeGreaterThan(66);
  await page.reload();
  await expect(props).toHaveAttribute("aria-current", "location");
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect(
    outline.getByRole("link", { name: "Agent tools", exact: true }),
  ).toHaveAttribute("data-visible", "");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(outline).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
