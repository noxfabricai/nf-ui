import { test, expect } from "@playwright/test";

const next = "http://127.0.0.1:3217";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const issued = "2026-01-31T23:30:00.000Z";

for (const base of ["/locale", "/locale-classic"]) {
  test(`${base} renders translated text without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(next + base + "/de");
      await expect(
        page.getByRole("navigation", { name: "Brotkrumen" }),
      ).toBeVisible();
      await expect(page.locator(".nf-metric")).toContainText("Keine Daten");
      const table = page.getByRole("table", { name: "Rechnungen" });
      await expect(table).toContainText(/1\.284,60\s€/);
      // The instant moves to Berlin and the plain date stays on its day.
      await expect(table).toContainText("1. Feb. 2026");
      await expect(table).toContainText("31. Jan. 2026");
      const pager = page.getByRole("navigation", {
        name: "Seiten für Rechnungen",
      });
      await expect(pager).toContainText("6–10 von 1.204");
      await expect(
        pager.getByRole("link", { name: "Nächste Seite", exact: true }),
      ).toHaveAttribute("href", "?page=3");
      await expect(
        page
          .getByRole("table", { name: "Audit-Ereignisse" })
          .locator(`time[datetime="${issued}"]`),
      ).toHaveText(/1\. Feb\. 2026, 00:30/);
    } finally {
      await context.close();
    }
  });

  test(`${base} hydrates and announces in the chosen language`, async ({
    browser,
  }) => {
    // The device settings differ from the page on purpose.
    const context = await browser.newContext({
      locale: "ja-JP",
      timezoneId: "America/New_York",
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(next + base + "/de", { waitUntil: "networkidle" });

      await page.getByLabel("Filterabfrage").fill("status:open");
      await button(page, "Filter anwenden").first().click();
      await expect(
        page.getByText("Unbekanntes Feld status an Position 1"),
      ).toBeVisible();
      await page.getByLabel("INV-2061 auswählen").check();
      await expect(page.getByLabel("Umfang der Aktion")).toContainText(
        "1 ausgewählt",
      );
      await button(page, "Erinnerung senden").click();
      await expect(
        page.getByText("Erinnerung senden · 1 Rechnung?"),
      ).toBeVisible();
      await button(page, "Bestätigen").click();
      await expect(page.getByText("1 erfolgreich")).toBeVisible();

      // Audit filters keep comparing UTC days and writing them to the URL.
      const from = page.getByLabel("Von (UTC)");
      const to = page.getByLabel("Bis (UTC)");
      const apply = button(page, "Filter anwenden").last();
      const events = page.getByRole("table", { name: "Audit-Ereignisse" });
      await from.fill("2026-01-31");
      await to.fill("2026-01-31");
      await apply.click();
      await expect(page).toHaveURL(/from=2026-01-31/);
      await expect(button(events, "req_7H2KQ9 ansehen")).toBeVisible();
      await expect(page.getByText("1 passendes Ereignis")).toBeVisible();
      await from.fill("2026-02-01");
      await to.fill("2026-02-01");
      await apply.click();
      await expect(button(events, "req_7H2KQ9 ansehen")).toHaveCount(0);
      await expect(page.getByText("0 passende Ereignisse")).toBeVisible();
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test(`${base} marks all library text and keeps English by default`, async ({
    page,
  }) => {
    await page.goto(next + base + "/en-XA", { waitUntil: "networkidle" });
    await button(page, "[Copy]").click();
    await page.getByLabel("[Select INV-2061]").check();
    await button(page, "[Visual]").click();
    await button(page, "[Add condition]").click();
    await button(page, "[Inspect req_7H2KQ9]").click();
    const unmarked = await page.locator("main").evaluate((main) => {
      const own =
        /^(Invoices|Acme console|Issued|Amount|Paid|Open invoices|Send reminder)$/;
      // Data, field names and format names are not library text.
      const data =
        /INV-\d+|avery@example\.com|invoice\.sent|req_7H2KQ9|^(number|amount|ID|[{}\[\]:=<>!~]+)$|\d/;
      const found = [];
      const check = (text) => {
        text = text?.trim();
        if (/\p{L}{2,}/u.test(text ?? "") && !/^\[.*\]$/s.test(text))
          if (!own.test(text) && !data.test(text)) found.push(text);
      };
      const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) check(walk.currentNode.data);
      for (const el of main.querySelectorAll("*"))
        for (const name of ["aria-label", "title", "placeholder", "alt"])
          check(el.getAttribute(name));
      return found;
    });
    expect(unmarked).toEqual([]);

    await page.goto(next + base + "/en");
    await expect(button(page, "Copy")).toBeVisible();
    await expect(page.getByText("Jan 31, 2026").first()).toBeVisible();
    await expect(
      page
        .getByRole("table", { name: "Audit events" })
        .getByText("Jan 31, 2026, 23:30 UTC"),
    ).toBeVisible();
    expect((await page.goto(next + base + "/xx")).status()).toBe(404);
  });
}

test("the docs show each part of the localization guide", async ({ page }) => {
  await page.goto("/docs/reference.html#LocaleProvider");
  const preview = page.locator("#LocaleProvider .preview");
  await expect(button(preview, "Kopieren")).toBeVisible();
  await expect(preview.locator("time").first()).toHaveText("00:30:00");
  await expect(preview.getByText("· Europe/Berlin")).toBeVisible();
  await expect(page.locator("#Localization")).toContainText("LocaleProvider");
});

test("page arrows stay centered next to their hidden names", async ({
  page,
}) => {
  await page.goto("/docs/reference.html#DataTable");
  const next = page
    .locator("#DataTable")
    .getByRole("link", { name: "Next page", exact: true });
  const offset = await next.evaluate((link) => {
    const center = (box) => box.x + box.width / 2;
    return (
      center(link.lastElementChild.getBoundingClientRect()) -
      center(link.getBoundingClientRect())
    );
  });
  expect(Math.abs(offset)).toBeLessThan(0.6);
});
