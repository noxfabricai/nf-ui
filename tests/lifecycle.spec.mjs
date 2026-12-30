import { test, expect } from "@playwright/test";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
async function demo(page, name) {
  await page.goto("/docs/reference.html#" + name);
  const el = page.locator("#" + name + " .preview");
  await el.scrollIntoViewIfNeeded();
  return el;
}
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

test("wizard validates, keeps values, drops secrets from drafts and creates once", async ({
  page,
}) => {
  const el = await demo(page, "ResourceWizard");
  await button(el, "Continue").click();
  await expect(el.getByRole("alert")).toHaveText("Required");
  await el.getByLabel("Name").fill("api");
  await el.getByLabel("Public endpoint").check();
  await button(el, "Continue").click();
  await el.getByLabel("Domain").fill("api.example.com");
  await el.getByLabel("Access token").fill("hunter2");
  await button(el, "Save draft").click();
  await button(el, "Back").click();
  await expect(el.getByLabel("Name")).toHaveValue("api");
  await button(el, "Continue").click();
  await button(el, "Continue").click();
  await expect(el).not.toContainText("hunter2");
  await expect(el).toContainText("$24 / month");
  await button(el, "Create resource").click();
  await expect(el).toContainText("Resource created");
  await expect(el.getByRole("group", { name: "Resource created" })).toBeFocused();
});

test("wizard marks its steps, continues on Enter and moves the focus", async ({
  page,
}) => {
  const el = await demo(page, "ResourceWizard");
  const steps = el.getByRole("listitem");
  await expect(steps).toHaveText(["1Basics", "2Review not started"]);
  await el.getByLabel("Name").press("Enter");
  await expect(el.getByLabel("Name")).toBeFocused();
  await expect(el.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
  await el.getByLabel("Name").fill("api");
  await el.getByLabel("Name").press("Enter");
  await expect(el.getByRole("group", { name: "Review" })).toBeFocused();
  await expect(steps).toHaveText(["Basics done", "2Review"]);
  await expect(steps.nth(1)).toHaveAttribute("aria-current", "step");
  await button(el, "Back").click();
  await expect(el.getByRole("group", { name: "Basics" })).toBeFocused();
});

test("key-value rows keep focus when reordered", async ({ page }) => {
  const el = await demo(page, "KeyValueEditor");
  await button(el, "Move down 1").press("Enter");
  await expect(el.getByLabel("Key 2")).toBeFocused();
  await expect(el.getByLabel("Key 2")).toHaveValue("REGION");
  await button(el, "Add entry").press("Enter");
  await expect(el.getByLabel("Key 3")).toBeFocused();
  await expect(el.getByTitle("Remove")).toHaveCount(3);
  for (let row = 3; row; row--) await button(el, "Remove row 1").press("Enter");
  await expect(el.getByText("No entries")).toBeVisible();
  await expect(button(el, "Add entry")).toBeFocused();
});

test("configuration keeps unknown fields and reports the parse position", async ({
  page,
}) => {
  const el = await demo(page, "ConfigurationEditor");
  await el.getByLabel("Name").fill("edge");
  await button(el, "YAML").click();
  const source = el.getByLabel("YAML configuration");
  await expect(source).toHaveValue(/team: core/);
  await source.fill("a: 1\na: 2");
  await expect(el.getByRole("alert")).toContainText("line 2");
  await expect(button(el, "Form")).toBeDisabled();
  await expect(el.locator(".nf-code-gutter mark")).toHaveText("2");
  await source.fill("a: 1");
  await button(el, "JSON").click();
  const json = el.getByLabel("JSON configuration");
  const lines = Array.from({ length: 40 }, (_, i) => `  "k${i}": ${i},`);
  lines[30] = "  k30: 30,";
  await json.fill("{\n" + lines.join("\n") + "\n}");
  await expect(el.getByRole("alert")).toHaveText(
    "JSON syntax error at line 32, column 3",
  );
  await expect(el.locator(".nf-code-gutter mark")).toHaveText("32");
  // The numbers follow the text.
  await json.evaluate((node) => (node.scrollTop = 300));
  await expect
    .poll(() =>
      el.locator(".nf-code-gutter").evaluate((node) => node.scrollTop),
    )
    .toBe(300);
});

test("diff masks secrets and rollback requires a reviewed plan", async ({
  page,
}) => {
  const el = await demo(page, "DeploymentManager");
  await el.getByLabel("Recovery version").selectOption("r17");
  await expect(el).not.toContainText("secret");
  await button(el, "Preview changes").click();
  await expect(el.getByRole("list", { name: "Changes by action" })).toHaveText(
    "Create 1Replace 1Update 1Delete 0",
  );
  await expect(button(el, "Roll back")).toBeDisabled();
  await el.getByLabel("I reviewed this plan").check();
  await button(el, "Roll back").click();
  await expect(el).toContainText("Rollback accepted");
});

test("destructive and unsaved dialogs gate actions and restore focus", async ({
  page,
}) => {
  let el = await demo(page, "DeleteDialog");
  await button(el, "Delete api").click();
  const dialog = page.getByRole("dialog");
  await expect(button(dialog, "Delete api")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(button(el, "Delete api")).toBeFocused();
  el = await demo(page, "UnsavedChangesGuard");
  await button(el, "Leave page").click();
  await expect(button(dialog, "Cancel")).toBeFocused();
  await button(dialog, "Save and leave").click();
  await expect(el.getByRole("status")).toHaveText("Left · saved");
});

test("delete dialog explains the effect, and Enter confirms a matching name", async ({
  page,
}) => {
  const el = await demo(page, "DeleteDialog");
  await button(el, "Delete api").click();
  const dialog = page.getByRole("dialog", { name: "Delete api?" });
  await expect(dialog).toHaveAccessibleDescription(
    /^2 resources depend on api and may stop working/,
  );
  await expect(
    dialog.getByRole("list", { name: "Dependent resources" }),
  ).toHaveText("workerscheduler");
  await expect(button(dialog, "Copy name")).toBeVisible();
  const name = dialog.getByRole("textbox", { name: "Type api to confirm" });
  await expect(name).toBeFocused();
  await name.fill("ap");
  await name.press("Enter");
  await expect(dialog).toBeVisible();
  await name.fill("api");
  await name.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(button(el, "Delete api")).toBeFocused();
});

test("diff lines up both versions of a line and stacks them on a narrow screen", async ({
  page,
}) => {
  const el = await demo(page, "DiffViewer");
  const changed = el.locator('tr[aria-current="true"]');
  await expect(el.getByText("Change 1 of 2")).toBeVisible();
  await expect(changed).toHaveText(/"replicas": 2,.*"replicas": 4,/);
  await expect(changed.locator("mark")).toHaveText(["2", "4"]);
  await button(el, "Next change").click();
  await expect(changed).toHaveText(/"timeout": 30/);
  await button(el, "Inline").click();
  await button(el, "Previous change").click();
  await expect(changed).toHaveCount(2);
  await button(el, "Side by side").click();
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(el.getByRole("columnheader", { name: "Content" })).toBeVisible();
  await expect(button(el, "Side by side")).toHaveCount(0);
  await expect(changed).toHaveCount(2);
});

test("change preview keeps the focus after the plan loads", async ({ page }) => {
  const el = await demo(page, "ChangePreview");
  await button(el, "Preview changes").press("Enter");
  await expect(button(el, "Refresh preview")).toBeFocused();
  await expect(el.getByRole("list", { name: "Changed resources" })).toHaveText(
    "UpdateapiReplaceworkerCreateworker-cache",
  );
});

test("dependency graph zooms and rules report matches, in dark compact", async ({
  page,
}) => {
  let el = await demo(page, "DependencyGraph");
  const graph = el.getByRole("region", { name: "Resource graph" });
  const overflows = () =>
    graph.evaluate((node) => node.scrollWidth > node.clientWidth);
  await expect.poll(overflows).toBe(false);
  await expect(el).toContainText("Cycle");
  await button(el, "Zoom in").click();
  await button(el, "Zoom in").click();
  await expect(button(el, "125% Reset zoom")).toBeVisible();
  expect(await overflows()).toBe(true);
  await button(el, "125% Reset zoom").click();
  await page.setViewportSize({ width: 375, height: 800 });
  await expect.poll(overflows).toBe(false);
  await page.setViewportSize({ width: 1380, height: 900 });
  await expect(el).toContainText("Affected dependents · Worker, Scheduler");
  await button(page, "Toggle theme").click();
  await button(page, "Switch to compact").click();
  el = await demo(page, "RulesEditor");
  await button(el, "Add rule").click();
  await expect(el.getByLabel("Rule 3 name")).toBeFocused();
  const sample = el.getByLabel("Sample input");
  await sample.fill('{"to":"a@example.com","size":2000}');
  await button(el, "Evaluate sample").click();
  await expect(el).toContainText("Action · hold");
  await expect(el.getByText("Overlapping match")).toHaveCount(2);
  await expect(el).toContainText("Matched rules · Large message, Rule 3");
  await expect(button(el, "Evaluate sample")).toBeFocused();
  await sample.fill("nope");
  await button(el, "Evaluate sample").click();
  await expect(el.getByRole("alert")).toBeVisible();
});

for (const route of ["/", "/classic"]) {
  test("Next.js lifecycle examples hydrate on " + route, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + route, {
      waitUntil: "networkidle",
    });
    const examples = page.getByRole("region", {
      name: "Resource lifecycle examples",
    });
    await expect(examples.getByRole("heading", { level: 3 })).toHaveCount(10);
    const wizard = examples.getByRole("region", {
      name: "ResourceWizard",
      exact: true,
    });
    await button(wizard, "Continue").click();
    await expect(wizard.getByRole("alert")).toHaveText("Required");
    await wizard.getByLabel("Name").fill("api");
    await button(wizard, "Continue").click();
    await expect(wizard).toContainText("$24 / month");
    await button(wizard, "Create resource").click();
    await expect(wizard).toContainText("Resource created");

    const config = examples.getByRole("region", {
      name: "ConfigurationEditor",
      exact: true,
    });
    await button(config, "YAML").click();
    await expect(config.getByLabel("YAML configuration")).toHaveValue(
      /team: core/,
    );
  });
}

test("documentation follows system theme even before hydration", async ({
  browser,
  page,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    colorScheme: "dark",
  });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto("http://127.0.0.1:4217/docs/reference.html");
    await expect(staticPage.locator(".site")).toHaveCSS("color-scheme", "dark");
  } finally {
    await context.close();
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/docs/reference.html");
  const site = page.locator(".site");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
  await expect(site).toHaveCSS("color-scheme", "dark");
  await button(page, "Toggle theme").click();
  await expect(site).toHaveCSS("color-scheme", "light");
  await button(page, "Toggle theme").click();
  await expect(site).toHaveCSS("color-scheme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(site).toHaveCSS("color-scheme", "light");
});
