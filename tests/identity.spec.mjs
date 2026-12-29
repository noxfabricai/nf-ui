import { expect, test } from "@playwright/test";

test("role edits preserve inherited and unavailable cells and require privilege review", async ({
  page,
}) => {
  await page.goto("/docs/reference.html#RoleEditor");
  const example = page.locator("#RoleEditor .preview");
  const logs = example.getByRole("row", { name: /^Delivery logs/ });
  await expect(logs).toContainText("Inherited grantOperations role");
  await expect(logs).toContainText("Unavailable");
  await expect(logs.getByRole("combobox")).toHaveCount(0);
  const read = example.getByLabel("Webhooks · Read");
  const write = example.getByLabel("Webhooks · Write");
  await read.press("Alt+ArrowRight");
  await expect(write).toBeFocused();
  await example.getByLabel("Action", { exact: true }).selectOption("write");
  await example
    .getByLabel("Permission", { exact: true })
    .selectOption("granted");
  await example.getByRole("button", { name: "Stage bulk edit" }).click();
  await expect(
    example.getByRole("button", { name: "Save changes" }),
  ).toHaveCount(0);
  await example
    .getByRole("button", { name: "Review changes (2)", exact: true })
    .click();
  const review = example.getByRole("region", { name: "Privilege changes" });
  await expect(review).toBeFocused();
  await expect(review.getByRole("listitem").first()).toHaveText(
    /Webhooks · Write\s*Explicit deny → Explicit grant/,
  );
  await expect(review).toContainText("Domains · Write");
  await expect(review).not.toContainText("Delivery logs");
  await example.getByRole("button", { name: "Save changes" }).click();
  await expect(example.getByText("r2", { exact: true })).toBeVisible();
  await expect(write).toHaveValue("granted");
  await expect(example.getByRole("status")).toHaveText("Changes saved.");
  await expect(
    example.getByRole("region", { name: "Permissions table scroll area" }),
  ).toBeFocused();
});

test("access inspector distinguishes a host deny from an unknown decision", async ({
  page,
}) => {
  await page.goto("/docs/reference.html#EffectiveAccessInspector");
  const example = page.locator("#EffectiveAccessInspector .preview");
  const inspector = example.getByRole("region", { name: "Effective access" });
  await expect(inspector.getByText("Denied", { exact: true })).toBeVisible();
  await expect(inspector).toContainText(
    "Inherited through Operations → Email operator",
  );
  await expect(
    inspector.getByRole("link", { name: "Production change freeze" }),
  ).toHaveAttribute("href", "#PermissionsMatrix");
  await example.getByLabel("Sample decision").selectOption("unknown");
  await expect(inspector.getByText("Unknown", { exact: true })).toBeVisible();
  await example.getByLabel("Sample decision").selectOption("allowed");
  await expect(
    inspector.getByRole("list", { name: "Grants" }).getByRole("listitem"),
  ).toHaveCount(2);
  await expect(inspector.getByRole("list", { name: "Denies" })).toHaveCount(0);
  await expect(inspector.getByText("Denied", { exact: true })).toHaveCount(0);
});

for (const route of ["/", "/classic"]) {
  test("Next.js hydrates the role editor on " + route, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + route);
    const example = page.getByRole("region", {
      name: "Identity and governance examples",
    });
    await example.getByLabel("Domains · Read").selectOption("denied");
    await example
      .getByRole("button", { name: "Review changes (1)", exact: true })
      .click();
    await expect(
      example.getByRole("region", { name: "Privilege changes" }),
    ).toContainText("Explicit deny");
  });
}

test("the matrix example edits permissions and can be read-only", async ({
  page,
}) => {
  await page.goto("/docs/reference.html#PermissionsMatrix");
  const example = page.locator("#PermissionsMatrix .preview");
  const write = example.getByLabel("Webhooks · Write");
  await write.selectOption("granted");
  await expect(write).toHaveValue("granted");
  await write.press("Alt+ArrowDown");
  await expect(example.getByLabel("Domains · Write")).toBeFocused();
  await example.getByRole("switch", { name: "Read only" }).check();
  await expect(example.getByRole("combobox")).toHaveCount(0);
  await expect(
    example.getByRole("row", { name: /^Webhooks/ }),
  ).toContainText(/Explicit grant.*Explicit grant/);
});

test("the matrix keeps one row height and explains its states", async ({
  page,
}) => {
  await page.goto("/docs/reference.html#PermissionsMatrix");
  const example = page.locator("#PermissionsMatrix .preview");
  const heights = await example
    .locator("tbody tr")
    .evaluateAll((rows) => rows.map((row) => row.offsetHeight));
  expect(new Set(heights).size).toBe(1);
  const states = example
    .getByRole("list", { name: "Permission states" })
    .getByRole("listitem");
  await expect(states).toHaveCount(5);
  // The resource stays in view while the table scrolls sideways.
  const table = example.getByRole("region", {
    name: "Permissions table scroll area",
  });
  await page.setViewportSize({ width: 375, height: 800 });
  const resource = example.getByRole("rowheader", { name: "Webhooks" });
  const left = (await resource.boundingBox()).x;
  await table.evaluate((el) => (el.scrollLeft = 200));
  expect((await resource.boundingBox()).x).toBe(left);
});
