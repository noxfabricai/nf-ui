import { expect, test } from "@playwright/test";
import { installContrast, setTheme } from "./contrast.mjs";

const next = "http://127.0.0.1:3217";
const vite = "/docs/console/?section=mail";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});
const parts = (page) => {
  const inbox = page.locator('[data-nf-part="inbox"]');
  const row = (subject) =>
    inbox.locator(".nf-mail-rows > li").filter({ hasText: subject });
  return {
    inbox,
    row,
    rows: inbox.locator(".nf-mail-rows > li"),
    bulk: inbox.getByRole("group", { name: "Actions for selected messages" }),
    link: (subject) => row(subject).locator(".nf-mail-open"),
    pick: (subject) => row(subject).getByRole("checkbox"),
    reader: inbox.locator(".nf-mail-reader"),
    subject: (name) => inbox.getByRole("heading", { name, exact: true }),
    search: inbox.getByRole("searchbox", { name: "Search mail" }),
    folder: inbox.getByRole("combobox", { name: "Mailbox" }),
    folders: inbox.getByRole("navigation", { name: "Mailboxes" }),
    news: inbox.locator(":scope > [aria-live]"),
    actions: inbox.getByRole("group", { name: "Actions for this message" }),
  };
};
const open = async (page, url = vite) => {
  await page.goto(url, { waitUntil: "networkidle" });
  return parts(page);
};
const docs = async (page) => {
  await page.goto("/docs/reference.html#Inbox", { waitUntil: "networkidle" });
  const preview = page.locator("#Inbox .preview");
  return {
    ...parts(preview),
    toggle: (name) => preview.getByRole("checkbox", { name, exact: true }),
  };
};
const orders = "Migration window for the orders database";
const invoice = "Invoice INV-2061 is ready";
const signIn = "New sign-in to your account";

for (const url of [next + "/tables/mail", next + "/tables-classic/mail", vite])
  test("a person works through the mail on " + url, async ({ page }) => {
    const p = await open(page, url);
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));

    // Read a conversation.
    await p.link(orders).press("Enter");
    await expect(p.subject(orders)).toBeVisible();
    await expect(p.reader).toContainText("Could you confirm by the end");
    await expect(p.news).toHaveText("Opened: " + orders);
    await expect(page).toHaveURL(/mail=m-/);
    await expect(p.link(orders)).toBeFocused();
    const contents = p.reader.locator(".nf-mail-content");
    await expect(contents).toHaveCount(1);
    await button(p.reader, "Expand all").click();
    await expect(contents).toHaveCount(3);

    // Mark it as read and star it.
    await expect(p.row(orders)).toHaveAttribute("data-unread", "true");
    await button(p.actions, "Mark as read").click();
    await expect(p.news).toHaveText("1 message marked as read.");
    await expect(p.row(orders)).not.toHaveAttribute("data-unread");
    await expect(button(p.actions, "Mark as unread")).toBeFocused();
    await button(p.actions, "Star").click();
    await expect(p.news).toHaveText("1 message starred.");
    await expect(button(p.row(orders), "Star: " + orders)).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Reply through the simulated adapter.
    await button(p.reader, "Reply").click();
    const reply = p.inbox.getByRole("form", { name: "Reply" });
    const message = reply.getByRole("textbox", { name: "Message" });
    await expect(reply.getByRole("textbox", { name: "To" })).toHaveValue(
      "tomas@northwind.example",
    );
    await expect(message).toBeFocused();
    await button(reply, "Send").click();
    await expect(reply).toContainText("Write a message.");
    await message.fill("Confirmed <b>for</b> Tuesday.");
    await button(reply, "Send").click();
    await expect(reply).toHaveCount(0);
    await expect(p.reader).toContainText("Confirmed <b>for</b> Tuesday.");
    await expect(page.getByText("no mail was sent")).toBeVisible();

    // Archive it: the message closes and the focus goes to the next row.
    await button(p.actions, "Archive").click();
    await expect(p.row(orders)).toHaveCount(0);
    await expect(p.reader).toContainText("No message is open");
    await expect(p.link(invoice)).toBeFocused();
    await expect(p.news).toHaveText("1 message archived.");

    // Search and filter.
    await p.search.fill("rate limits");
    await expect(p.rows.first()).toContainText("Question about rate limits");
    await expect(p.news).toHaveText(/^\d+ messages?$/);
    const all = await p.rows.count();
    const unread = button(p.inbox, "Unread");
    await unread.click();
    await expect(unread).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => p.rows.count()).toBeLessThan(all);
    for (const row of await p.rows.all())
      await expect(row).toHaveAttribute("data-unread", "true");
    await p.search.fill("nothing like this");
    await expect(p.inbox).toContainText("No messages match");
    await button(p.inbox, "Clear search and filters").click();
    await expect(p.search).toBeFocused();
    await expect(p.rows).toHaveCount(10);

    // Several messages at once.
    await p.pick(invoice).check();
    await p.pick(signIn).check();
    await expect(p.bulk).toContainText("2 selected");
    await button(p.bulk, "Move to").click();
    await button(p.bulk, "Follow up").click();
    await expect(p.news).toHaveText("2 messages moved to Follow up.");
    await expect(p.bulk).toHaveCount(0);
    await expect(p.row(invoice)).toHaveCount(0);

    // No request left for a mail server.
    expect(requests.filter((each) => /\.example/.test(each))).toEqual([]);
  });

test("selection crosses pages and ends with another folder", async ({
  page,
}) => {
  const p = await open(page);
  const all = p.inbox.getByRole("checkbox", { name: "Select this page" });
  await all.check();
  await expect(p.bulk).toContainText("10 selected");
  await expect(p.inbox).toContainText(
    "All 10 on this page are selected, not all 30",
  );
  await p.inbox.getByRole("button", { name: /next/i }).click();
  await expect(all).not.toBeChecked();
  await expect(p.inbox).toContainText(
    "10 selected messages are on other pages.",
  );
  await p.rows.nth(2).getByRole("checkbox").check();
  await p.rows
    .nth(5)
    .getByRole("checkbox")
    .click({ modifiers: ["Shift"] });
  await expect(p.bulk).toContainText("14 selected");
  expect(await all.evaluate((box) => box.indeterminate)).toBe(true);
  await p.folders.getByRole("button", { name: "Sent" }).click();
  await expect(p.bulk).toHaveCount(0);
  await expect(p.rows).toHaveCount(1);
  await expect(p.rows).toContainText("To: Priya Nair");
});

test("deleting asks first, and is final only in the trash", async ({
  page,
}) => {
  const p = await open(page);
  const dialog = page.getByRole("dialog", { name: "Delete 1 message?" });
  await p.link(invoice).focus();
  await page.keyboard.press("Delete");
  await expect(dialog).toContainText("Deleted messages stay in Trash");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(p.link(invoice)).toBeFocused();
  await page.keyboard.press("Delete");
  await button(dialog, "Delete").click();
  await expect(p.row(invoice)).toHaveCount(0);
  await expect(p.news).toHaveText("1 message deleted.");
  await expect(p.inbox.locator(".nf-mail-open:focus")).toHaveCount(1);

  await p.folders.getByRole("button", { name: "Trash" }).click();
  await p.link(invoice).click();
  await button(p.actions, "Delete").click();
  await expect(dialog).toContainText("This cannot be undone.");
  await button(dialog, "Delete").click();
  await expect(p.row(invoice)).toHaveCount(0);
  await expect(p.reader).toContainText("No message is open");
});

test("a failed change keeps everything and can be retried", async ({
  page,
}) => {
  const p = await docs(page);
  const fail = p.toggle("Simulate failures");
  const dialog = page.getByRole("dialog", { name: "Delete 1 message?" });
  await p.pick(invoice).check();
  await fail.check();
  await button(p.bulk, "Archive").click();
  const alert = p.inbox.getByRole("alert");
  await expect(alert).toContainText("1 message could not be archived.");
  await expect(p.pick(invoice)).toBeChecked();

  await button(p.bulk, "Delete").click();
  await button(dialog, "Delete").click();
  await expect(dialog).toContainText("Nothing was deleted. Try again.");
  await button(dialog, "Cancel").click();
  await expect(p.row(invoice)).toBeVisible();

  await button(p.bulk, "Archive").click();
  await expect(alert).toBeVisible();
  await fail.uncheck();
  await button(alert, "Retry").click();
  await expect(p.row(invoice)).toHaveCount(0);
  await expect(alert).toHaveCount(0);

  // The message itself can fail to load as well.
  await fail.check();
  await p.link(orders).click();
  await expect(p.reader.getByRole("alert")).toContainText(
    "The message could not be loaded.",
  );
  await fail.uncheck();
  await button(p.reader, "Retry").click();
  await expect(p.reader).toContainText("Could you confirm");

  // A reply that was not sent keeps its text.
  await button(p.reader, "Reply").click();
  await fail.check();
  const reply = p.inbox.getByRole("form", { name: "Reply" });
  const message = reply.getByRole("textbox", { name: "Message" });
  await message.fill("Yes");
  await button(reply, "Send").click();
  await expect(reply.getByRole("alert")).toContainText("was not sent");
  await expect(message).toHaveValue("Yes");
});

test("loading and empty mailboxes are explained", async ({ page }) => {
  const p = await docs(page);
  await p.toggle("Simulate loading").check();
  await expect(p.inbox.getByText("Loading messages")).toHaveCount(1);
  await expect(p.inbox.locator(".nf-mail-rows")).toHaveAttribute(
    "aria-busy",
    "true",
  );
  await p.toggle("Simulate loading").uncheck();
  await p.toggle("Empty mailbox").check();
  await expect(p.inbox).toContainText("No messages in Inbox");
});

test("the keyboard works through the list", async ({ page }) => {
  const p = await open(page);
  const at = (n) => p.rows.nth(n).locator(".nf-mail-open");
  await at(0).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(at(2)).toBeFocused();
  await page.keyboard.press("End");
  await expect(at(9)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(at(0)).toBeFocused();
  // The list is one Tab stop for each column.
  await expect(p.inbox.locator('.nf-mail-open[tabindex="0"]')).toHaveCount(1);

  await page.keyboard.press("x");
  await expect(p.bulk).toContainText("1 selected");
  await page.keyboard.press("Escape");
  await expect(p.bulk).toHaveCount(0);
  await page.keyboard.press("s");
  await expect(p.news).toHaveText("1 message starred.");
  await expect(at(0)).toBeFocused();
  await page.keyboard.press("u");
  await expect(p.news).toHaveText("1 message marked as read.");

  await page.keyboard.press("Enter");
  await expect(p.reader).toContainText("Could you confirm");
  await page.keyboard.press("r");
  const message = p.inbox
    .getByRole("form")
    .getByRole("textbox", { name: "Message" });
  await expect(message).toBeFocused();
  // Letters are text while people type.
  await page.keyboard.type("excuse me / sure");
  await expect(message).toHaveValue("excuse me / sure");
  await expect(p.row(orders)).toHaveCount(1);
  await button(p.inbox, "Discard").click();
  await expect(button(p.reader, "Reply")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(p.reader).toContainText("No message is open");
  await expect(p.link(orders)).toBeFocused();

  await page.keyboard.press("/");
  await expect(p.search).toBeFocused();
  const help = button(p.inbox, "Keyboard shortcuts");
  await help.click();
  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" }),
  ).toContainText("Mark as read or unread");
  await page.keyboard.press("Escape");
  await expect(help).toBeFocused();
});

test("the URL opens a message and Back closes it", async ({ page }) => {
  const p = await open(page);
  await p.link(orders).click();
  await expect(p.reader).toContainText("Could you confirm");
  await page.goBack();
  await expect(p.reader).toContainText("No message is open");
  await page.goForward();
  await expect(p.reader).toContainText("Could you confirm");
  await page.reload();
  await expect(p.reader).toContainText("Could you confirm");
  // Another page of the console does not keep the message.
  await page.getByRole("link", { name: "Email logs" }).first().click();
  await expect(p.inbox).toHaveCount(0);
  await expect(page).not.toHaveURL(/mail=m-/);
});

test("formatted mail cannot run code or load images on its own", async ({
  page,
}) => {
  const loaded = [];
  await page.route("https://mail.example.com/**", (route) => {
    loaded.push(route.request());
    return route.fulfill({ status: 200, contentType: "image/gif", body: "" });
  });
  const p = await open(page);
  await p.link(invoice).click();
  await expect(p.reader).toContainText("Your invoice INV-2061 for December");
  const frame = p.reader.locator("iframe");
  await expect(frame).toHaveCount(0);
  await button(p.reader, "Show formatting").click();
  await expect(
    frame.contentFrame().getByText("Invoice INV-2061", { exact: true }),
  ).toBeVisible();
  await expect(frame).toHaveAttribute(
    "sandbox",
    "allow-popups allow-popups-to-escape-sandbox",
  );
  // The frame has another origin, so neither side can read the other.
  expect(await frame.evaluate((node) => node.contentDocument)).toBe(null);
  await expect(p.reader).toContainText("Images from other servers are blocked");
  expect(loaded).toEqual([]);
  await button(p.reader, "Show images").click();
  await expect.poll(() => loaded.length).toBeGreaterThan(0);
  expect(loaded[0].headers().referer).toBeUndefined();
  await expect(frame).toBeFocused();
});

test("a phone shows the list or the message, and keeps the place", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const p = await open(page);
  const subject = "Weekly delivery report";
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  await expect(p.reader).toBeHidden();
  await expect(p.folders).toBeHidden();
  await p.link(subject).scrollIntoViewIfNeeded();
  const list = p.inbox.locator(".nf-mail-rows");
  const before = await list.evaluate((node) => node.scrollTop);
  expect(before).toBeGreaterThan(0);
  await p.link(subject).click();
  await expect(p.reader).toBeFocused();
  await expect(p.search).toBeHidden();
  expect(await width()).toBe(375);
  await button(p.reader, "Back to the list").click();
  await expect(p.link(subject)).toBeFocused();
  expect(await list.evaluate((node) => node.scrollTop)).toBe(before);

  await p.folder.selectOption("drafts");
  await expect(p.rows).toHaveCount(1);
  await p.rows.locator(".nf-mail-open").click();
  await button(p.reader, "Edit draft").click();
  await expect(p.inbox.getByRole("textbox", { name: "Subject" })).toHaveValue(
    "Post-incident review for December 21",
  );
  expect(await width()).toBe(375);
});

test("the list of shortcuts shows its keys on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const p = await docs(page);
  await button(p.inbox, "Keyboard shortcuts").click();
  const keys = page
    .getByRole("dialog", { name: "Keyboard shortcuts" })
    .locator("kbd.nf-key");
  await expect(keys.first()).toBeVisible();
  await expect(keys.filter({ hasText: "Esc" })).toBeVisible();
});

test("the panes follow the space of the inbox", async ({ page }) => {
  const p = await open(page);
  await expect(p.folders).toBeVisible();
  await expect(p.folder).toBeHidden();
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(p.folders).toBeHidden();
  await expect(p.folder).toBeVisible();
  await expect(p.reader).toBeVisible();
  for (const width of [1380, 900, 375]) {
    await page.setViewportSize({ width, height: 900 });
    // No control is cut off, and no line of them wraps.
    const outside = await p.inbox.locator(".nf-mail-list").evaluate((list) => {
      const box = list.getBoundingClientRect();
      return [...list.querySelectorAll("button, select, input")].filter(
        (node) => {
          if (!node.getClientRects().length) return false;
          const own = node.getBoundingClientRect();
          return own.left < box.left || own.right > box.right + 0.5;
        },
      ).length;
    });
    expect(outside, String(width)).toBe(0);
    const heights = () =>
      p.inbox
        .locator(".nf-mail-list > .nf-mail-bar")
        .evaluateAll((bars) =>
          bars.map((bar) => bar.getBoundingClientRect().height),
        );
    expect(Math.max(...(await heights())), String(width)).toBeLessThan(45);
    const all = p.inbox.getByRole("checkbox", { name: "Select this page" });
    await all.check();
    expect(Math.max(...(await heights())), String(width)).toBeLessThan(45);
    await all.uncheck();
  }
});

for (const theme of ["light", "dark"])
  test("the inbox stays readable in " + theme, async ({ page }) => {
    const p = await docs(page);
    await setTheme(page, theme);
    await installContrast(page);
    const tooWeak = () =>
      p.inbox
        .locator(":is(span, button, select, h2, h3, dt, bdi, div, strong)")
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (node) =>
                node.getClientRects().length &&
                [...node.childNodes].some(
                  (child) => child.nodeType === 3 && child.data.trim(),
                ),
            )
            .map((node) => [
              node.textContent.slice(0, 30),
              contrast(getComputedStyle(node).color, node),
            ])
            .filter(([, ratio]) => ratio < 4.5),
        );
    await p.pick(invoice).check();
    expect(await tooWeak()).toEqual([]);
    await p.link(orders).click();
    await expect(p.reader).toContainText("Could you confirm");
    expect(await tooWeak()).toEqual([]);
  });
