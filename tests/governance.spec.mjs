import { expect, test } from "@playwright/test";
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

test("allowlist normalizes prefixes and blocks overlaps before confirmation", async ({
  page,
}) => {
  const el = await preview(page, "NetworkAllowlistEditor");
  const ranges = el.getByLabel("Network ranges");
  await ranges.fill("192.0.2.5/24\n192.0.2.0/25");
  await button(el, "Preview ranges").click();
  await expect(el.getByRole("alert")).toContainText("Overlapping");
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
}) => {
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
  await expect(el.locator("[aria-live]")).toHaveText("1 matching events");
  await expect(button(el, "Export audit events")).toHaveCount(0);
  await button(el, "Inspect req_role").click();
  await expect(
    el.getByRole("region", { name: "Audit event details" }),
  ).toContainText("192.0.2.10");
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
  await expect(el.getByRole("dialog")).toContainText("nf_demo_secret_v3");
  await page.keyboard.press("Escape");
  await expect(el).not.toContainText("nf_demo_secret");
  await expect(button(el, "Reveal v3")).toBeFocused();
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
