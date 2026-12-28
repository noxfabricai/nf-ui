import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { ShortcutKeys, ShortcutManager } from "@noxfabric/ui";
import { resolveShortcuts } from "@noxfabric/ui/models";
import {
  isReserved,
  matchShortcut,
  pressedKeys,
  readKeys,
  readPreferences,
  shortcutConflicts,
} from "../packages/ui/dist/shortcut-models.js";

const scopes = [
  { id: "all", label: "Everywhere" },
  { id: "list", label: "List", exclusive: true },
  { id: "logs", label: "Logs", exclusive: true },
];
const shortcut = (id, scope, keys, rest) => ({
  id,
  label: "Do " + id,
  scope,
  keys,
  ...rest,
});
const saved = (rest) => ({
  version: 1,
  enabled: true,
  keys: {},
  disabled: [],
  ...rest,
});

test("keys have one spelling, and unusable ones are refused", () => {
  for (const [given, expected] of [
    ["Shift + Mod+K", "mod+shift+k"],
    ["?", "?"],
    ["mod+plus", "mod+plus"],
    ["F12", "f12"],
    ["alt+ArrowUp", "alt+arrowup"],
    ["é", "é"],
    ["enter", null],
    ["shift+space", null],
    ["mod+tab", null],
    ["escape", null],
    ["shift+/", null],
    ["shift+1", null],
    ["ctrl+k", null],
    ["mod+mod+k", null],
    ["mod++", null],
    ["mod", null],
    ["f25", null],
    ["", null],
    [undefined, null],
    [{}, null],
  ])
    assert.equal(readKeys(given), expected, String(given));
  assert.ok(isReserved("mod+t") && isReserved("mod+c"));
  assert.ok(!isReserved("t") && !isReserved("mod+k"));
});

test("key presses follow the platform and the keyboard layout", () => {
  const press = (key, code, held = "", apple = false) =>
    pressedKeys(
      {
        key,
        code,
        ctrlKey: held.includes("c"),
        metaKey: held.includes("m"),
        altKey: held.includes("a"),
        shiftKey: held.includes("s"),
        getModifierState: (name) => name === "AltGraph" && held.includes("g"),
      },
      apple,
    );
  assert.equal(press("K", "KeyK", "cs"), "mod+shift+k");
  assert.equal(press("k", "KeyK", "m", true), "mod+k");
  // Control on a Mac and the Windows key belong to the system.
  assert.equal(press("k", "KeyK", "c", true), null);
  assert.equal(press("k", "KeyK", "m"), null);
  assert.equal(press("?", "Slash", "s"), "?");
  assert.equal(press("+", "Equal", "cs"), "mod+plus");
  assert.equal(press(" ", "Space", "c"), "mod+space");
  // Caps Lock is not Shift.
  assert.equal(press("K", "KeyK"), "k");
  // Option types another character, and Cyrillic layouts have no Latin letters.
  assert.equal(press("˚", "KeyK", "a", true), "alt+k");
  assert.equal(press("Dead", "KeyE", "a", true), "alt+e");
  assert.equal(press("л", "KeyK", "c"), "mod+k");
  // AltGr+Q types @ on a German keyboard, and is not Ctrl+Alt+Q.
  assert.equal(press("@", "KeyQ", "cag"), "@");
});

test("broken or newer preferences give the defaults", () => {
  const defaults = saved();
  for (const value of [
    undefined,
    null,
    "x",
    [],
    { version: 2, enabled: false, keys: { a: "k" }, disabled: ["a"] },
    { version: 1, keys: "x", disabled: "x" },
  ])
    assert.deepEqual(readPreferences(value), defaults);
  assert.deepEqual(
    readPreferences(
      saved({
        enabled: false,
        keys: { a: "Shift+Mod+K", b: null, c: "tab", gone: "g" },
        disabled: ["a", "a", 3],
      }),
    ),
    saved({
      enabled: false,
      keys: { a: "mod+shift+k", b: null, gone: "g" },
      disabled: ["a"],
    }),
  );
});

test("resolved shortcuts have the keys of the person", () => {
  const list = [
    shortcut("a", "all", "a"),
    shortcut("b", "all", "b"),
    shortcut("fixed", "all", "mod+k", { fixed: true }),
    shortcut("a", "all", "z"),
    shortcut("none", "all"),
  ];
  const own = saved({
    keys: { a: "x", b: null, fixed: "y" },
    disabled: ["a", "fixed"],
  });
  const brief = (preferences) =>
    resolveShortcuts(list, preferences).map((s) => [s.id, s.keys, s.enabled]);
  assert.deepEqual(brief(own), [
    ["a", "x", false],
    ["b", null, true],
    ["fixed", "mod+k", true],
    ["none", null, true],
  ]);
  assert.deepEqual(
    brief({ ...own, enabled: false }).map(([, , enabled]) => enabled),
    [false, false, true, false],
  );
  assert.equal(resolveShortcuts(list, own)[0].defaultKeys, "a");
});

test("only shortcuts that work at the same time are in conflict", () => {
  const conflicts = (list, preferences) =>
    Object.fromEntries(
      [...shortcutConflicts(resolveShortcuts(list, preferences), scopes)].map(
        ([id, others]) => [id, others.map((other) => other.id)],
      ),
    );
  const list = [
    shortcut("list", "list", "j"),
    shortcut("logs", "logs", "j"),
    shortcut("same", "logs", "f"),
    shortcut("fixed", "all", "mod+k", { fixed: true }),
    shortcut("none", "all"),
    shortcut("none2", "all"),
  ];
  assert.deepEqual(conflicts(list), {});
  const wide = [...list, shortcut("wide", "all", "j")];
  assert.deepEqual(conflicts(wide), {
    list: ["wide"],
    logs: ["wide"],
    wide: ["list", "logs"],
  });
  assert.deepEqual(conflicts(wide, saved({ disabled: ["wide"] })), {});
  assert.deepEqual(conflicts(list, saved({ keys: { same: "mod+k" } })), {
    same: ["fixed"],
    fixed: ["same"],
  });
});

test("one shortcut runs, also in a conflict", () => {
  const list = [
    shortcut("first", "all", "k"),
    shortcut("second", "all", "s"),
    shortcut("list", "list", "j"),
    shortcut("logs", "logs", "j"),
  ];
  const run = (keys, scope, preferences, all = list) =>
    matchShortcut(resolveShortcuts(all, preferences), scopes, scope, keys)?.id;
  assert.equal(run("j", "list"), "list");
  assert.equal(run("j", "logs"), "logs");
  assert.equal(run("j", null), undefined);
  assert.equal(run("k", "logs"), "first");
  const own = saved({ keys: { second: "k" } });
  assert.equal(run("k", null, own), "second");
  assert.equal(run("s", null, own), undefined);
  assert.equal(run("k", null, { ...own, enabled: false }), undefined);
  const fixed = shortcut("fixed", "all", "k", { fixed: true });
  assert.equal(run("k", null, own, [...list, fixed]), "fixed");
});

test("the list renders on the server for both platforms", () => {
  const html = (props) =>
    render(
      h(ShortcutManager, {
        scopes,
        shortcuts: [
          shortcut("a", "all", "mod+a"),
          shortcut("b", "logs", "b", { fixed: true }),
          shortcut("lost", "gone", "g"),
        ],
        ...props,
      }),
    );
  const plain = html();
  assert.match(plain, /<h3[^>]*>Everywhere<\/h3>/);
  assert.match(plain, />Ctrl<\/kbd>/);
  assert.match(plain, />Fixed</);
  // Nothing is hidden when its scope is missing, and empty scopes are left out.
  assert.match(plain, /<h3[^>]*>gone<\/h3>/);
  assert.doesNotMatch(plain, /<h3[^>]*>List<|<button|<input|style=/);
  assert.match(html({ platform: "apple" }), /⌘<\/span><[^>]*>Command</);
  const editable = html({ onSave() {} });
  assert.match(editable, /aria-label="Change keys: Do a"/);
  assert.doesNotMatch(editable, /aria-label="[^"]*Do b"/);
  const failed = html({ onSave() {}, error: "Offline", onRetry() {} });
  assert.match(failed, /role="alert".*Offline.*Retry/);
  assert.doesNotMatch(failed, /Change keys|role="switch"/);
  assert.match(html({ isLoading: true }), /aria-busy="true".*Loading/);
  assert.match(html({ shortcuts: [] }), /No shortcuts/);
  assert.match(
    html({ preferences: saved({ enabled: false }) }),
    /Keyboard shortcuts are off/,
  );
  assert.equal(
    render(h(ShortcutKeys, { scopes, shortcuts: [], onShortcut() {} })),
    "",
  );
});
