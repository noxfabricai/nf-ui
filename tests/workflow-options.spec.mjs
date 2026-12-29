import { expect, test } from "@playwright/test";

for (const path of ["/workflow-options", "/workflow-options-classic"]) {
  test(`protected deletion requires the resource name, a reason and reauthentication on ${path}`, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + path);
    await page.getByRole("button", { name: "Open protected deletion" }).click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", { name: "Delete demo" });
    await dialog.getByRole("textbox", { name: "Reason for deletion" }).fill("Maintenance");
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("textbox", { name: /type.*demo/i }).fill("demo");
    await confirm.click();
    await expect(dialog.getByRole("alert")).toHaveText("Your identity was not confirmed. Nothing was deleted.");
    await expect(page.getByRole("status", { name: "Deletion result" })).toBeEmpty();
    await dialog.getByRole("textbox", { name: "Reason for deletion" }).fill("Cleanup");
    await confirm.click();
    await expect(dialog.getByRole("alert")).toHaveText("Delete failed. Two running jobs still use demo.");
    await expect(confirm).toBeFocused();
    await dialog.getByRole("textbox", { name: "Reason for deletion" }).fill("Maintenance");
    await confirm.click();
    await expect(page.getByRole("status", { name: "Deletion result" })).toHaveText("Maintenance");
    await page.getByRole("button", { name: "Open default deletion" }).click();
    await expect(dialog.getByRole("textbox", { name: "Reason for deletion" })).toHaveCount(0);
    await dialog.getByRole("textbox", { name: /type.*demo/i }).fill("demo");
    await confirm.click();
    await expect(page.getByRole("status", { name: "Deletion result" })).toHaveText("Deleted");
  });

  test(`audit queries sanitize filters and forward pages and custom time windows on ${path}`, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + path + "?audit.operation=hidden");
    await expect(page.getByLabel("Audit query")).toContainText('"operation":""');
    await expect(page.getByRole("textbox", { name: "Operation" })).toHaveCount(0);
    await page.getByRole("textbox", { name: "Actor" }).fill("  Billing  ");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page.getByLabel("Audit query")).toContainText('"actor":"Billing"');
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page.getByLabel("Audit query")).toContainText('"page":2');
    await page.getByRole("button", { name: /^Time range/ }).click();
    await page.getByRole("radio", { name: "Last five minutes" }).check();
    await page.getByRole("button", { name: "Apply range", exact: true }).click();
    await expect(page.getByLabel("Range start")).toHaveText("600000");
  });

  test(`every tab of the inspector works after an event is selected on ${path}`, async ({ page }) => {
    await page.goto("http://127.0.0.1:3217" + path);
    const tab = (view, name) => view.getByRole("tab", { name, exact: true });
    for (const name of ["Own selection", "Host selection"]) {
      const view = page.getByRole("region", { name });
      await view.getByRole("button", { name: /^Accepted/ }).click();
      await expect(tab(view, "Payload")).toHaveAttribute("aria-selected", "true");
      await expect(view.locator(".nf-json")).toContainText("Accepted");
      await tab(view, "Headers").click();
      await expect(view.locator("pre")).toContainText("Message-ID");
      await tab(view, "Webhooks").click();
      await expect(view).toContainText("Webhook attempts (0)");
      await tab(view, "Payload").click();
      await expect(view.locator(".nf-json")).toContainText("Accepted");
      await tab(view, "Overview").click();
      await expect(view).toContainText("Recipient");
      await view.getByRole("button", { name: /^Bounced/ }).click();
      await expect(view.locator(".nf-json")).toContainText("Bounced");
    }
    // A selection that comes from the host still opens the payload.
    const host = page.getByRole("region", { name: "Host selection" });
    await tab(host, "Headers").click();
    await host.getByRole("button", { name: "Show the first event" }).click();
    await expect(host.locator(".nf-json")).toContainText("Accepted");
    // Without a payload tab, an event does not change the tab.
    const limited = page.getByRole("region", { name: "Without payload" });
    await tab(limited, "Headers").click();
    await limited.getByRole("button", { name: /^Accepted/ }).click();
    await expect(limited.locator("pre")).toContainText("Message-ID");
  });
}
