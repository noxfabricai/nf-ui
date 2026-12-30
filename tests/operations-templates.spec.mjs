import { test, expect } from "@playwright/test";

// The production builds, which npm run docs puts in the docs site. The checks
// that every template shares are in console-templates.spec.mjs.
const observability = "/docs/templates/observability-workspace/";
const deployments = "/docs/templates/deployment-console/";
const topology = "/docs/templates/topology-explorer/";
const rows = (page, name) =>
  page.getByRole("table", { name, exact: true }).locator("tbody tr");
const panel = (page, name) => page.getByRole("region", { name, exact: true });
const logLines = (page) =>
  page.getByRole("region", { name: "Log stream" }).getByRole("button");

let problems;
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
});
test.afterEach(() => expect(problems).toEqual([]));

test("a request connects its trace and its logs", async ({ page }) => {
  await page.goto(observability);
  await expect(page.getByText("Following the last hour")).toBeVisible();
  await expect(rows(page, "Requests")).toHaveCount(8);
  const link = rows(page, "Requests").nth(2).getByRole("link");
  const id = await link.textContent();
  await link.press("Enter");
  await expect(page).toHaveURL(new RegExp("correlation=" + id));
  const trace = panel(page, "Trace");
  await expect(trace).toBeFocused();
  await expect(trace.getByText(/^Trace of /)).toBeVisible();
  const spans = trace.getByRole("button", { name: /\d ms$/ });
  const count = await spans.count();
  expect(count).toBeGreaterThan(2);
  // One record for each span, and none of another request.
  await expect(logLines(page)).toHaveCount(count);
  await expect(page.getByText(`Only the records of ${id}.`)).toBeVisible();

  // A span links to the logs of its service.
  await spans.filter({ hasText: "orders-db" }).first().press("Enter");
  await trace.getByRole("link", { name: "View logs" }).press("Enter");
  await expect(page).toHaveURL(/service=orders-db/);
  await expect(page.getByLabel("Service")).toHaveValue("orders-db");
  await expect(panel(page, "Logs")).toBeFocused();
  await expect(logLines(page).first()).toContainText("orders-db");
  expect(await logLines(page).count()).toBeLessThan(count);

  // The same link shows the same request after a reload.
  await page.reload();
  await expect(trace.getByText(/^Trace of /)).toBeVisible();
  await page.getByRole("link", { name: "Clear request" }).press("Enter");
  await expect(trace).toHaveCount(0);
  await expect(page.getByLabel("Correlation ID")).toBeFocused();
  await expect(page.getByLabel("Correlation ID")).toHaveValue("");
});

test("every panel follows the time range in the URL", async ({ page }) => {
  await page.goto(observability);
  await expect(rows(page, "Requests")).toHaveCount(8);
  await expect(logLines(page).first()).toBeVisible();
  const id = await rows(page, "Requests")
    .first()
    .getByRole("link")
    .textContent();
  await page.getByRole("button", { name: /^Time range/ }).press("Enter");
  await page.getByLabel("Last 15 minutes").check();
  await page.getByLabel(/^Time zone/).selectOption("Asia/Tokyo");
  await page.getByLabel(/^Comparison/).selectOption("previous");
  await page.getByRole("button", { name: "Apply range" }).press("Enter");
  await expect(page).toHaveURL(/from=\d+&to=\d+&zone=Asia%2FTokyo/);
  const params = new URL(page.url()).searchParams;
  expect(params.get("to") - params.get("from")).toBe(15 * 60_000);
  expect(params.get("compareTo")).toBe(params.get("from"));
  await expect(page.getByText("Fixed time range").first()).toBeVisible();
  await expect(panel(page, "Metrics").getByText(/^From /)).toHaveCount(3);
  await expect(rows(page, "Requests").first()).toContainText("GMT+9");
  // A fixed range gets no new records.
  await expect(logLines(page).first()).toBeVisible();
  const last = await logLines(page).last().textContent();
  await page.waitForTimeout(2500);
  await expect(logLines(page).last()).toHaveText(last);

  // An hour that is over does not have the request. Its trace still opens.
  const end = Date.now() - 6 * 60 * 60_000;
  await page.goto(
    `${observability}?from=${end - 3_600_000}&to=${end}&zone=UTC&correlation=${id}`,
  );
  const notice = page.getByText("This request is outside the time range");
  await expect(notice).toBeVisible();
  await expect(logLines(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Show its time" }).click();
  await expect(notice).toHaveCount(0);
  await expect(logLines(page).first()).toBeVisible();
  await page.getByRole("link", { name: "Follow the last hour" }).click();
  await expect(page).not.toHaveURL(/from=/);
  // A broken range falls back to the last hour.
  await page.goto(observability + "?from=5&to=1");
  await expect(page.getByText("Following the last hour")).toBeVisible();
});

test("logs stream in, and an unknown request says so", async ({ page }) => {
  // The sample starts a request in every 10 seconds.
  test.setTimeout(45_000);
  await page.goto(observability);
  await expect(logLines(page).first()).toBeVisible();
  const last = await logLines(page).last().textContent();
  await expect(logLines(page).last()).not.toHaveText(last, { timeout: 25_000 });
  const field = page.getByLabel("Correlation ID");
  await field.fill("req_none");
  await field.press("Enter");
  await expect(page.getByText("No trace for this ID")).toBeVisible();
  await expect(page.getByText("No logs yet")).toBeVisible();
  await page.goto(observability + "?source=error&correlation=req_1");
  await expect(page.getByText("Could not load this trace")).toBeVisible();
  await expect(page.getByText("Stream interrupted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reconnect" })).toBeVisible();
});

test("a rollback is compared, reviewed and followed", async ({ page }) => {
  // The stages of the sample take 16 seconds.
  test.setTimeout(45_000);
  await page.goto(deployments);
  await page.getByRole("link", { name: "Checkout API" }).press("Enter");
  await expect(page).toHaveTitle("checkout-api · Acme console");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(
    page.getByText("Affected dependents · Web storefront, Mobile gateway"),
  ).toBeVisible();

  await page.getByRole("link", { name: "Compare r46" }).press("Enter");
  await expect(page).toHaveURL(/revision=r46/);
  const rollback = panel(page, "Rollback");
  await expect(rollback).toBeFocused();
  await expect(
    rollback.getByRole("row", { name: /checkout-api:2\.14\.0/ }),
  ).toBeVisible();
  await rollback
    .getByRole("button", { name: "Preview changes" })
    .press("Enter");
  const start = rollback.getByRole("button", { name: "Roll back to r46" });
  await expect(start).toBeDisabled();
  await rollback.getByLabel("I reviewed this plan").press("Space");
  await start.press("Enter");

  await expect(
    page.getByText("The rollback to r46 has started."),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/revision=/);
  const current = panel(page, "Current deployment");
  await expect(current).toBeFocused();
  await expect(current).toContainText("Raise the memory limit");
  await expect(current.getByRole("progressbar")).toBeVisible();
  await expect(page.getByText("Deploying", { exact: true })).toBeVisible();
  // Another rollback waits for this one.
  await page.getByRole("link", { name: "Compare r45" }).click();
  await expect(page.getByText("A deployment is running")).toBeVisible();
  await expect(current.getByText("completed")).toHaveCount(4, {
    timeout: 25_000,
  });
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  await expect(
    rollback.getByRole("button", { name: "Preview changes" }),
  ).toBeVisible();
});

test("a rollback that is rejected gives the reason", async ({ page }) => {
  await page.goto(deployments + "?service=checkout-api&revision=r41");
  const rollback = panel(page, "Rollback");
  await rollback.getByRole("button", { name: "Preview changes" }).click();
  await rollback.getByLabel("I reviewed this plan").check();
  await rollback.getByRole("button", { name: "Roll back to r41" }).click();
  await expect(rollback.getByRole("alert")).toBeVisible();
  await expect(
    rollback.getByText("The image of r41 was deleted after 90 days."),
  ).toBeVisible();
  await expect(panel(page, "Current deployment")).toContainText("r47");
});

test("deployments say what failed, is missing or is empty", async ({
  page,
}) => {
  await page.goto(deployments + "?service=inventory-api");
  await expect(page.getByText("This deployment failed")).toBeVisible();
  await page.goto(deployments + "?service=checkout-api&revision=r1");
  await expect(page.getByText("Revision not found")).toBeVisible();
  await page.goto(deployments + "?service=nothing");
  await expect(page.getByText("Service not found")).toBeVisible();
  await page.getByRole("link", { name: "View all services" }).click();
  await expect(rows(page, "Services")).toHaveCount(4);
  await page.goto(deployments + "?service=checkout-api&source=error");
  await expect(page.getByText("Could not load this deployment")).toBeVisible();
});

test("the tree, the graph and the inspector share a selection", async ({
  page,
}) => {
  await page.goto(topology);
  const inspector = panel(page, "Inspector");
  const title = inspector.getByRole("heading");
  await expect(title).toHaveText("Orders database");
  const tree = page.getByRole("tree");
  await tree.getByRole("treeitem", { name: "Compute" }).press("ArrowRight");
  const item = tree.getByRole("treeitem", { name: "Checkout API" });
  await item.press("Enter");
  await expect(page).toHaveURL(/resource=checkout-api/);
  await expect(item).toHaveAttribute("aria-selected", "true");
  await expect(item).toBeFocused();
  await expect(title).toHaveText("Checkout API");
  const graph = page.getByRole("region", { name: "Resource graph" });
  await expect(graph.getByRole("button", { pressed: true })).toContainText(
    "Checkout API",
  );

  await inspector.getByRole("link", { name: "Inventory API" }).press("Enter");
  await expect(inspector).toBeFocused();
  await expect(title).toHaveText("Inventory API");
  await expect(item).toHaveAttribute("aria-selected", "false");
  await graph
    .getByRole("button", { name: /Orders read replica/ })
    .press("Enter");
  await expect(inspector.getByText("Degraded")).toBeVisible();

  const impact = page.getByLabel("Show impact of a change");
  await impact.press("Space");
  await expect(page).toHaveURL(/impact=1/);
  await expect(graph.getByText("Affected", { exact: true })).toHaveCount(3);
  await page.reload();
  await expect(graph.getByText("Affected", { exact: true })).toHaveCount(3);
  await page.goBack();
  await expect(impact).not.toBeChecked();
});

test("each environment has its own resources", async ({ page }) => {
  await page.goto(topology + "?resource=orders-replica");
  await expect(page.getByText("Degraded")).toBeVisible();
  await page.getByLabel("Environment").selectOption("Staging");
  await expect(page).not.toHaveURL(/resource=/);
  await expect(panel(page, "Inspector")).toContainText("eu-central-1");
  await expect(page.getByText("Text view · 6 resources")).toBeVisible();
  await page.goto(topology + "?environment=Staging&resource=orders-replica");
  await expect(page.getByText("Resource not found")).toBeVisible();
  // The inspector fails on its own.
  await page.goto(topology + "?source=error&resource=orders-db");
  await expect(page.getByText("Could not load this resource")).toBeVisible();
  await expect(page.getByText("Could not load dependencies")).toBeVisible();
});
