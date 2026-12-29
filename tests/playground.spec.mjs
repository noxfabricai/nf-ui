import { test, expect } from "@playwright/test";

const open = async (page, id) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/docs/reference.html#" + id);
  return { section: page.locator("#" + id), errors };
};

test("the landing section links to every playground", async ({ page }) => {
  await page.goto("/docs/reference.html");
  const overview = page.locator("#Overview");
  for (const [name, id] of [
    ["Log playground", "Log-playground"],
    ["Trace playground", "Trace-playground"],
    ["Diff playground", "Diff-playground"],
  ]) {
    await overview.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp("#" + id + "$"));
    await expect(page.locator("#" + id)).toBeInViewport();
  }
});
test("data, theme and density change the preview and the code", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { section, errors } = await open(page, "Trace-playground");
  const view = section.locator(".playground-view");
  const code = section.getByRole("region", {
    name: "TraceWaterfall example code",
  });
  await expect(view.getByRole("button", { name: /Charge card/ })).toBeVisible();

  await section.getByLabel("Sample").selectOption("Parallel queries");
  await expect(view.getByRole("button", { name: /Query usage/ })).toBeVisible();
  await expect(view.getByText("Charge card")).toHaveCount(0);
  await section.getByLabel("Theme").selectOption("dark");
  await section.getByLabel("Density").selectOption("compact");
  await expect(view).toHaveAttribute("data-theme", "dark");
  await expect(view).toHaveAttribute("data-density", "compact");
  await expect(code).toContainText('<Theme theme="dark" density="compact">');

  const data = section.getByLabel("Data", { exact: true });
  await data.fill(
    '[{"id":"mine","label":"My request","start":0,"durationMs":12}]',
  );
  await expect(view.getByRole("button", { name: /My request/ })).toBeVisible();
  await section.getByRole("button", { name: "Copy snippet" }).click();
  await expect(section.getByText("Copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('label: "My request"');
  expect(copied).toBe(await code.textContent());

  await data.fill("[{");
  await expect(data).toHaveAttribute("aria-invalid", "true");
  await expect(section.getByText(/not valid JSON/)).toBeVisible();
  await expect(view.getByRole("button", { name: /My request/ })).toBeVisible();
  await section.getByRole("button", { name: "Reset data" }).click();
  await expect(data).not.toHaveAttribute("aria-invalid", "true");
  await expect(view.getByRole("button", { name: /Query usage/ })).toBeVisible();
  expect(errors).toEqual([]);
});
test("the log playground streams on request and starts clean with new data", async ({
  page,
}) => {
  const { section, errors } = await open(page, "Log-playground");
  const stream = section.getByRole("region", { name: "Log stream" });
  await expect(stream.getByRole("button")).toHaveCount(6);
  await section.getByLabel("Keep sending records").check();
  await expect(stream.getByRole("button")).toHaveCount(7);
  await expect(
    section.getByRole("region", { name: "LiveLogViewer example code" }),
  ).toContainText("setInterval");
  await section.getByLabel("Keep sending records").uncheck();
  await section.getByLabel("Sample").selectOption("Email delivery");
  await expect(stream.getByRole("button")).toHaveCount(4);
  await section.getByLabel("Sample").selectOption("No records");
  await expect(stream.getByRole("button")).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("the diff playground masks secrets and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const { section, errors } = await open(page, "Diff-playground");
  const view = section.locator(".playground-view");
  await expect(view.getByText(/replicas.*4/)).toBeVisible();
  await expect(view.getByText("sample-a")).toHaveCount(0);
  await section.getByLabel("Sample").selectOption("No changes");
  await expect(view.getByText("No changes")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("the shadcn registry is published with the docs", async ({ request }) => {
  const index = await (await request.get("/docs/r/registry.json")).json();
  expect(index.items.length).toBeGreaterThan(80);
  const table = await (await request.get("/docs/r/data-table.json")).json();
  expect(table.registryDependencies).toEqual([
    "https://noxfabricai.github.io/nf-ui/r/foundation.json",
  ]);
  expect(table.files.map((file) => file.path)).toContain("nf-ui/table.tsx");
});
