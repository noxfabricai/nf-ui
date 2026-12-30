import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

// The production builds, which npm run docs puts in the docs site. The checks
// that every template shares are in console-templates.spec.mjs.
const provisioning = "/docs/templates/provisioning-wizard/";
const identity = "/docs/templates/identity-access-console/";
const billing = "/docs/templates/billing-usage-portal/";
const rows = (page, name) =>
  page.getByRole("table", { name, exact: true }).locator("tbody tr");
const button = (page, name) => page.getByRole("button", { name, exact: true });
/** A field by its whole label. Required ones have an asterisk after it. */
const field = (page, label) =>
  page.getByLabel(
    new RegExp(`^${label.replace(/[()%]/g, "\\$&")}\\s*\\*?$`),
  );
const choose = (page, label, option) =>
  field(page, label).selectOption(option);
const fill = (page, label, text) => field(page, label).fill(text);

let problems;
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

/** Fills the wizard for a worker, up to the review. */
async function reviewWorker(page, name) {
  await fill(page, "Name", name);
  await choose(page, "Type", "Background worker");
  await choose(page, "Region", "eu-central-1");
  await button(page, "Continue").press("Enter");
  await choose(page, "Size", "Small · 1 vCPU, 1 GB");
  await fill(page, "Instances", "2");
  await button(page, "Continue").press("Enter");
}

test("the steps of the wizard follow the answers", async ({ page }) => {
  await page.goto(provisioning);
  await page.getByRole("link", { name: "Create resource" }).press("Enter");
  await expect(page).toHaveURL(/view=new/);
  await expect(page.getByRole("main")).toBeFocused();
  const steps = page
    .getByRole("list")
    .filter({ hasText: "Review" })
    .getByRole("listitem");
  await button(page, "Continue").press("Enter");
  await expect(field(page, "Name")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await fill(page, "Name", "Reports");
  await expect(
    field(page, "Name"),
  ).toHaveAccessibleDescription(/lowercase letters/);
  await fill(page, "Name", "reports");
  await choose(page, "Region", "us-east-1");
  await choose(page, "Type", "Web service");
  await expect(steps).toContainText(["Basics", "Compute", "Network", "Review"]);
  await button(page, "Continue").click();
  await choose(page, "Size", "Large · 4 vCPU, 8 GB");
  await fill(page, "Instances", "21");
  await button(page, "Continue").click();
  await expect(page.getByLabel("Instances")).toHaveAccessibleDescription(
    /from 1 to 20/,
  );
  await fill(page, "Instances", "2");
  await button(page, "Continue").click();
  await choose(page, "Access", "Public");
  await expect(steps).toContainText([
    "Basics",
    "Compute",
    "Network",
    "Domain",
    "Review",
  ]);

  // Another type has other steps, and the review leaves out the old answers.
  await button(page, "Back").click();
  await button(page, "Back").click();
  await choose(page, "Type", "PostgreSQL database");
  await expect(steps).toContainText([
    "Basics",
    "Database",
    "Storage and backups",
    "Review",
  ]);
  await button(page, "Continue").click();
  await choose(page, "Version", "PostgreSQL 18");
  await choose(page, "Size", "Small · 2 vCPU, 4 GB");
  await choose(page, "Availability", "Three zones");
  await fill(page, "Administrator password", "not-a-real-one");
  await button(page, "Continue").click();
  await fill(page, "Storage (GB)", "100");
  await fill(page, "Backup retention (days)", "7");
  await button(page, "Continue").click();
  await expect(page.getByText("$171.50 per month")).toBeVisible();
  await expect(page.getByText("Storage: $34.50")).toBeVisible();
  await expect(page.getByText("••••••")).toBeVisible();
  await expect(page.getByText("not-a-real-one")).toHaveCount(0);
  await expect(page.getByText("Instances", { exact: true })).toHaveCount(0);
});

test("a resource is created in stages", async ({ page }) => {
  await page.goto(provisioning + "?view=new");
  await reviewWorker(page, "image-resizer");
  await expect(page.getByText("$24.00 per month")).toBeVisible();
  await button(page, "Create resource").press("Enter");
  await expect(page).toHaveURL(/\?resource=res_\d+$/);
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "image-resizer",
  );
  await expect(page.getByText("Creating", { exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(page.getByText("Running", { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await page.getByRole("link", { name: "Resources" }).click();
  await expect(rows(page, "Resources")).toHaveCount(6);
  await expect(rows(page, "Resources").first()).toContainText("image-resizer");
});

test("a rejected creation says why and keeps the answers", async ({ page }) => {
  await page.goto(provisioning + "?view=new");
  await reviewWorker(page, "orders-db");
  await expect(page.getByText("$24.00 per month")).toBeVisible();
  await button(page, "Create resource").click();
  await expect(page.getByRole("alert")).toContainText(
    "The name orders-db is taken.",
  );
  await button(page, "Back").click();
  await expect(page.getByLabel("Instances")).toHaveValue("2");
  await button(page, "Back").click();
  await fill(page, "Name", "orders-sync");
  await button(page, "Continue").click();
  await button(page, "Continue").click();
  await expect(page.getByText("$24.00 per month")).toBeVisible();
  await button(page, "Create resource").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "orders-sync",
  );
});

test("a draft comes back without the password", async ({ page }) => {
  await page.goto(provisioning + "?view=new");
  await fill(page, "Name", "archive-db");
  await choose(page, "Type", "PostgreSQL database");
  await choose(page, "Region", "us-east-1");
  await button(page, "Continue").click();
  await choose(page, "Version", "PostgreSQL 17");
  await fill(page, "Administrator password", "not-a-real-one");
  await button(page, "Save draft").press("Enter");
  await expect(page.getByText(/^Draft saved/)).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("not-a-real-one");
  await page.reload();
  await expect(page.getByText(/^Draft restored/)).toBeVisible();
  await expect(field(page, "Name")).toHaveValue(
    "archive-db",
  );
  await button(page, "Continue").click();
  await expect(page.getByLabel("Version")).toHaveValue("PostgreSQL 17");
  await expect(page.getByLabel("Administrator password")).toHaveValue("");
});

test("a failed stage is retried from its link", async ({ page }) => {
  await page.goto(provisioning + "?resource=res_4005");
  const creation = page.getByRole("region", { name: "Creation" });
  await expect(creation.getByText("A stage failed")).toBeVisible();
  await button(creation, "Retry").press("Enter");
  await expect(creation).toBeFocused();
  await expect(creation.getByText("A stage failed")).toHaveCount(0);
  await expect(page.getByText("Running", { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await page.goto(provisioning + "?resource=res_1");
  await expect(page.getByText("Resource not found")).toBeVisible();
  await page.goto(provisioning + "?view=new&source=error");
  await expect(page.getByText("Could not load the options")).toBeVisible();
});

test("a role change is reviewed, and changes access and the history", async ({
  page,
}) => {
  await page.goto(identity);
  await page.getByRole("link", { name: "Operator" }).press("Enter");
  await expect(page).toHaveURL(/role=operator/);
  await expect(rows(page, "Members")).toHaveCount(3);
  await choose(page, "Secrets · Write", "granted");
  await button(page, "Review changes (1)").press("Enter");
  await expect(
    page.getByRole("region", { name: "Privilege changes" }),
  ).toContainText("Secrets · WriteNo explicit permission → Explicit grant");
  await button(page, "Save changes").press("Enter");
  await expect(
    page.getByText("The permissions of Operator are saved."),
  ).toBeVisible();
  await expect(page.getByText("r13", { exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: "Permissions" })).toBeFocused();

  await page.getByRole("link", { name: "Roles" }).click();
  await page.getByRole("link", { name: "Effective access" }).click();
  await choose(page, "Person or account", "Sofia Marin");
  await choose(page, "Action", "Write");
  await choose(page, "Resource", "Secrets");
  const decision = page.getByRole("region", { name: "Effective access" }).last();
  await expect(decision).toContainText("Allowed");
  await expect(decision).toContainText("Inherited through Platform team");
  await page.getByRole("link", { name: "Audit history" }).click();
  await expect(rows(page, "Audit events").first()).toContainText("role.update");
  await button(page, "Inspect req_5034").press("Enter");
  await expect(
    page.getByRole("region", { name: "Audit event details" }),
  ).toContainText("secrets.write");
});

test("a rejected role change keeps the edits", async ({ page }) => {
  await page.goto(identity + "?role=operator");
  await choose(page, "Deployments · Write", "denied");
  await button(page, "Review changes (1)").click();
  await button(page, "Save changes").click();
  await expect(
    page.getByText("deploy-bot needs Write on Deployments to deploy."),
  ).toBeVisible();
  await expect(page.getByLabel("Deployments · Write")).toHaveValue("denied");
  await expect(page.getByText("r12", { exact: true })).toBeVisible();
  // A managed role is shown, and cannot be changed.
  await page.goto(identity + "?role=administrator");
  await expect(page.getByText(/^This role is managed/)).toBeVisible();
  await expect(rows(page, "Permissions matrix")).toHaveCount(5);
  await expect(page.getByLabel(/ · /)).toHaveCount(0);
  await page.goto(identity + "?role=nobody");
  await expect(page.getByText("Role not found")).toBeVisible();
});

test("a link explains one access decision", async ({ page }) => {
  await page.goto(
    identity +
      "?view=access&principal=james.okafor&action=write&resource=billing",
  );
  const decision = page.getByRole("region", { name: "Effective access" }).last();
  await expect(decision).toContainText("Denied");
  await expect(decision.getByRole("listitem")).toHaveCount(2);
  await choose(page, "Resource", "Audit log");
  await expect(decision).toContainText("Unknown");
  await page.goBack();
  await expect(decision).toContainText("Denied");
  // The link of the inspector does not load the page again.
  await page.evaluate(() => (window.isSamePage = true));
  await decision.getByRole("link", { name: "Operator" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Operator");
  expect(await page.evaluate(() => window.isSamePage)).toBe(true);
});

test("an API key shows its value once", async ({ page }) => {
  await page.goto(identity + "?view=keys");
  await expect(rows(page, "API keys")).toHaveCount(3);
  await button(page, "Create an API key").press("Enter");
  await fill(page, "Key name", "Backup job");
  await choose(page, "Environment", "Staging");
  const expiry = new Date(Date.now() + 30 * 86_400_000);
  await fill(page, "Expiry date (UTC)", expiry.toISOString().slice(0, 10));
  await page.getByLabel("Read secrets").check();
  await button(page, "Create key").press("Enter");
  const value = page.getByRole("dialog");
  await expect(value.getByText(/^sample_[0-9a-f]{32}$/)).toBeVisible();
  // The list has the new key behind the dialog, which stays open.
  await expect(
    rows(page, "API keys").filter({ hasText: "Backup job" }),
  ).toBeVisible();
  await expect(value).toBeVisible();
  await value.getByRole("button").last().click();
  await expect(page.getByText(/^sample_[0-9a-f]{32}$/)).toHaveCount(0);
  await expect(rows(page, "API keys")).toHaveCount(4);

  await button(page, "Rotate Cost report").click();
  await button(page, "Confirm rotate").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Revoke CI pipeline").press("Enter");
  await button(page, "Confirm revoke").click();
  await expect(page.getByText("Key revoked.")).toBeVisible();
  await expect(button(page, "Revoke CI pipeline")).toBeDisabled();
});

test("the audit history is filtered, paged and exported", async ({ page }) => {
  await page.goto(identity + "?view=audit");
  await expect(rows(page, "Audit events")).toHaveCount(10);
  await expect(page.getByText("Matching events: 34")).toBeVisible();
  await button(page, "Next page").click();
  await expect(page.getByText("Page 2 of 4")).toBeVisible();
  await expect(button(page, "Inspect req_5023")).toBeVisible();
  await fill(page, "Operation", "api_key");
  await page.getByLabel("Operation").press("Enter");
  await expect(page).toHaveURL(/audit\.operation=api_key/);
  await expect(rows(page, "Audit events").first()).toContainText(
    "api_key.rotate",
  );
  await expect(
    rows(page, "Audit events").filter({ hasNotText: "api_key" }),
  ).toHaveCount(0);
  const total = Number(
    (await page.getByText(/^Matching events: /).textContent()).split(": ")[1],
  );
  const download = page.waitForEvent("download");
  await button(page, "Export audit events").click();
  const file = await readFile(await (await download).path(), "utf8");
  expect(file.trim().split("\n")).toHaveLength(total);
  await page.reload();
  await expect(page.getByLabel("Operation")).toHaveValue("api_key");
  await expect(page.getByText(`Matching events: ${total}`)).toBeVisible();
  // The filters belong to this page only.
  await page.getByRole("link", { name: "API keys" }).click();
  await expect(page).not.toHaveURL(/audit\./);
});

test("costs keep the account, the month and the filters in the link", async ({
  page,
}) => {
  await page.goto(billing);
  const costs = rows(page, "Costs by Service");
  await expect(costs).toHaveCount(5);
  await page.getByLabel("Period").selectOption({ index: 1 });
  await expect(page).toHaveURL(/period=\d{4}-\d{2}/);
  await expect(page.getByText(/^This period is incomplete/)).toHaveCount(0);
  await choose(page, "Group by", "Project");
  await expect(rows(page, "Costs by Project")).toHaveCount(2);
  await choose(page, "Region", "eu-central-1");
  await expect(rows(page, "Costs by Project")).toHaveCount(1);
  await page.getByLabel(/^Compare with/).uncheck();
  await expect(page).toHaveURL(/compare=off/);
  await page.reload();
  await expect(page.getByLabel(/^Compare with/)).not.toBeChecked();
  await expect(page.getByLabel("Region")).toHaveValue("eu-central-1");
  await expect(rows(page, "Costs by Project")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await button(page, "Export costs").click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^costs-acme-us-\d{4}-\d{2}\.csv$/);
  expect(await readFile(await file.path(), "utf8")).toContain("Storefront,USD");
});

test("every account and invoice has its own currency", async ({ page }) => {
  await page.goto(billing);
  await expect(rows(page, "Costs by Service").first()).toContainText("$");
  await page.getByLabel("Account").focus();
  await choose(page, "Account", "acme-jp");
  await expect(page.getByLabel("Account")).toBeFocused();
  // Yen have no decimals.
  await expect(rows(page, "Costs by Service").first()).toContainText(
    /¥[\d,]+(?!\.)/,
  );
  await expect(rows(page, "Costs by Service").first()).not.toContainText("$");
  await page.getByRole("link", { name: "Invoices" }).press("Enter");
  await expect(page).toHaveURL(/account=acme-jp/);
  const invoice = (id) =>
    page.getByRole("heading", { name: id }).locator("xpath=ancestor::section[1]");
  await expect(invoice(/INV-.*-JP/).first()).toContainText("¥");
  await expect(invoice(/MKT-.*-JP/)).toContainText("$249.00");
  await expect(invoice(/MKT-.*-JP/)).toContainText("unavailable");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Download/ }).first().click();
  expect(await readFile(await (await download).path(), "utf8")).toContain("¥");
  await page.getByRole("button", { name: /^Download/ }).last().press("Enter");
  await expect(page.getByRole("alert")).toContainText("could not be downloaded");
});

test("a higher limit is requested, and a refusal says why", async ({
  page,
}) => {
  await page.goto(billing + "?view=usage");
  await expect(page.getByText("Build minutes is over the limit")).toBeVisible();
  await expect(page.getByRole("meter")).toHaveCount(4);
  await choose(page, "Region or scope", "vCPU in eu-central-1");
  await expect(page.getByText(/^No increase requests/)).toBeVisible();
  await fill(page, "Desired limit", "150");
  await page.getByLabel("Desired limit").press("Enter");
  await expect(page.getByLabel("Desired limit")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await fill(page, "Desired limit", "500");
  await page.getByLabel("Desired limit").press("Enter");
  await expect(page.getByText("Increase request submitted.")).toBeVisible();
  await expect(page.getByText("Requested limit: 500")).toBeVisible();
  await choose(page, "Region or scope", "vCPU in ap-northeast-1");
  await fill(page, "Desired limit", "160");
  await button(page, "Request increase").click();
  await expect(
    page.getByText("This region has no capacity left."),
  ).toBeVisible();
  await expect(page.getByLabel("Desired limit")).toHaveValue("160");
});

test("the alerts of a budget are saved for its link", async ({ page }) => {
  await page.goto(billing + "?view=budgets&account=acme-de");
  await expect(rows(page, "Budgets")).toHaveCount(3);
  await expect(rows(page, "Budgets").first()).toContainText("€");
  await page.getByRole("link", { name: "Database" }).press("Enter");
  await expect(page).toHaveURL(/budget=database/);
  const alerts = page.getByRole("group", { name: "Alerts of Database" });
  await expect(alerts).toBeFocused();
  await fill(alerts, "Alert recipients", "someone@fabrikam.example");
  await button(alerts, "Save alert rule").click();
  await expect(
    alerts.getByText(/is not a member of this organization/),
  ).toBeVisible();
  await fill(alerts, "Alert recipients", "platform@acme.example");
  await fill(alerts, "Alert threshold (%)", "90");
  await page.getByLabel("Alert threshold (%)").press("Enter");
  await expect(alerts.getByText("Alert rule saved.")).toBeVisible();
  await page.getByRole("link", { name: "Compute" }).click();
  await expect(page.getByLabel("Alert threshold (%)")).toHaveValue("80");
  await page.getByRole("link", { name: "Database" }).click();
  await expect(page.getByLabel("Alert threshold (%)")).toHaveValue("90");
});

test("every page of the consoles is empty and fails on its own", async ({
  page,
}) => {
  for (const [url, empty, service] of [
    [identity + "?view=access", "No people or accounts yet", "directory"],
    [identity + "?view=keys", "No API keys", "credential"],
    [identity + "?view=audit", "No audit events yet", "audit"],
    [billing + "?view=usage", "No usage yet", "usage"],
    [billing + "?view=budgets", "No budgets yet", "budget"],
    [billing + "?view=invoices", "No invoices yet", "invoice"],
  ]) {
    await page.goto(url + "&source=empty");
    await expect(page.getByText(empty)).toBeVisible();
    await page.goto(url + "&source=error");
    await expect(
      page.getByText(`The ${service} service could not be reached.`),
    ).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(1);
  }
});
