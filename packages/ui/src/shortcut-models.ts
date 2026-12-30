export type ShortcutScope = {
  id: string;
  /** Heading of the group, such as "Everywhere" or "Logs". */
  label: string;
  description?: string;
  /**
   * Works only while it is the currentScope, like one page of several. Its keys
   * can be used again in another exclusive scope. Other scopes always work.
   */
  exclusive?: boolean;
};
/** Plain data, so a server component can pass it. */
export type Shortcut = {
  id: string;
  label: string;
  description?: string;
  /** ID of a ShortcutScope. */
  scope: string;
  /**
   * Default keys, such as "mod+shift+k", "alt+arrowup", "?" or "f2". mod is
   * Command on Apple devices and Ctrl elsewhere. The other modifiers are alt and
   * shift. Write the character that shift gives, so "?" and not "shift+/", and
   * "plus" for "+". Tab and Escape cannot be used, and keys like Enter and the
   * arrows need mod or alt. Without valid keys, people can still add some.
   */
  keys?: string;
  /** Handled elsewhere in your app. Shown and protected, but never changed. */
  fixed?: boolean;
  /** Also works while people type, as long as its keys include mod. */
  allowInText?: boolean;
};
/** What one person changed, as plain JSON. */
export type ShortcutPreferences = {
  /** Format of this data. */
  version: 1;
  /** False turns off every shortcut that is not fixed. */
  enabled: boolean;
  /** Changed keys by shortcut ID. Null leaves a shortcut without keys. */
  keys: Record<string, string | null>;
  /** IDs of the shortcuts that are turned off. */
  disabled: string[];
};
export type ResolvedShortcut = Omit<Shortcut, "keys"> & {
  /** The keys in use, or null without any. */
  keys: string | null;
  defaultKeys: string | null;
  /** False when the person turned it, or all shortcuts, off. */
  enabled: boolean;
};

const modifiers = ["mod", "alt", "shift"];
export const namedKeys = [
  "enter",
  "space",
  "backspace",
  "delete",
  "insert",
  "home",
  "end",
  "pageup",
  "pagedown",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
] as const;
export const isNamedKey = (key: string): key is (typeof namedKeys)[number] =>
  (namedKeys as readonly string[]).includes(key);
const isFunctionKey = (key: string) => /^f([1-9]|1\d|2[0-4])$/.test(key);
const isLetter = (key: string) => /^\p{L}$/u.test(key);
/** Characters where shift gives another character are written as that one. */
const takesShift = (key: string) =>
  isLetter(key) || isNamedKey(key) || isFunctionKey(key);

const join = (used: (name: string) => boolean, key: string) =>
  [...modifiers.filter(used), key].join("+");

/** Keys in one spelling, or null when they cannot be used for a shortcut. */
export function readKeys(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const parts = value
    .toLowerCase()
    .split("+")
    .map((part) => part.trim());
  const key = parts.pop()!;
  if (
    new Set(parts).size !== parts.length ||
    !parts.every((part) => modifiers.includes(part))
  )
    return null;
  const named = isNamedKey(key);
  if (
    !named &&
    key !== "plus" &&
    !isFunctionKey(key) &&
    !/^[\p{L}\p{N}\p{P}\p{S}]$/u.test(key)
  )
    return null;
  if (named && !parts.includes("mod") && !parts.includes("alt")) return null;
  if (parts.includes("shift") && !takesShift(key)) return null;
  return join((name) => parts.includes(name), key);
}

type KeyPress = Pick<
  KeyboardEvent,
  | "key"
  | "code"
  | "ctrlKey"
  | "metaKey"
  | "altKey"
  | "shiftKey"
  | "getModifierState"
>;
/**
 * The keys of an event in the spelling of readKeys, which can still refuse
 * them. Null for Control on Apple devices and the Windows key elsewhere, which
 * belong to the system.
 */
export function pressedKeys(event: KeyPress, apple: boolean): string | null {
  // AltGr types characters, but reports Ctrl and Alt on Windows.
  const types = !apple && event.getModifierState("AltGraph");
  const alt = event.altKey && !types;
  const ctrl = event.ctrlKey && !types;
  if (apple ? ctrl : event.metaKey) return null;
  let key = event.key;
  // Option changes the character on Apple devices, and layouts such as Cyrillic
  // have no Latin letters. The position of the key tells the letter.
  const [, letter, digit] = /^(?:Key([A-Z])|Digit(\d))$/.exec(event.code) ?? [];
  if (apple && alt) key = letter ?? digit ?? key;
  else if (letter && key.length === 1 && key > "~") key = letter;
  key = key === " " ? "space" : key === "+" ? "plus" : key.toLowerCase();
  return join(
    (name) =>
      name === "mod"
        ? apple
          ? event.metaKey
          : ctrl
        : name === "alt"
          ? alt
          : event.shiftKey && takesShift(key),
    key,
  );
}

/**
 * Keys that people cannot choose: the browser never gives up the first ones,
 * and copying, undoing and zooming have to keep working. A default can use them.
 */
// prettier-ignore
const reserved = [
  "n", "t", "w", "q", "shift+n", "shift+t", "shift+w", "shift+q",
  "a", "c", "v", "x", "z", "shift+z", "plus", "-", "=", "0",
];
export const isReserved = (keys: string) =>
  keys.startsWith("mod+") && reserved.includes(keys.slice(4));

/** Saved data that is missing, broken or in a newer format gives the defaults. */
export function readPreferences(saved: unknown): ShortcutPreferences {
  const data = (saved ?? {}) as Partial<ShortcutPreferences>;
  const usable = data.version === 1;
  const keys = usable && typeof data.keys === "object" ? data.keys : null;
  const disabled = usable && Array.isArray(data.disabled) ? data.disabled : [];
  return {
    version: 1,
    enabled: !usable || data.enabled !== false,
    // IDs that are unknown today stay, because the shortcut can come back.
    keys: Object.fromEntries(
      Object.entries(keys ?? {}).flatMap(([id, value]) => {
        const own = readKeys(value);
        return own || value === null ? [[id, own]] : [];
      }),
    ),
    disabled: [...new Set(disabled.filter((id) => typeof id === "string"))],
  };
}

/**
 * The shortcuts with the keys that this person uses. Use it to show keys in a
 * menu or a tooltip. The first shortcut wins when an ID is there twice.
 */
export function resolveShortcuts(
  shortcuts: readonly Shortcut[],
  preferences?: ShortcutPreferences | null,
): ResolvedShortcut[] {
  const { enabled, keys, disabled } = readPreferences(preferences);
  const own = new Map(Object.entries(keys));
  const seen = new Set<string>();
  return shortcuts.flatMap((shortcut) => {
    const { id, fixed } = shortcut;
    if (seen.has(id)) return [];
    seen.add(id);
    const defaultKeys = readKeys(shortcut.keys);
    const changed = !fixed && own.has(id);
    return {
      ...shortcut,
      defaultKeys,
      keys: changed ? own.get(id)! : defaultKeys,
      enabled: !!fixed || (enabled && !disabled.includes(id)),
    };
  });
}

/** Shortcuts with the same keys that can be in use at the same time. */
export function shortcutConflicts(
  shortcuts: readonly ResolvedShortcut[],
  scopes: readonly ShortcutScope[],
): Map<string, ResolvedShortcut[]> {
  const exclusive = new Set(
    scopes.filter((scope) => scope.exclusive).map(({ id }) => id),
  );
  const used = shortcuts.filter(({ keys, enabled }) => keys && enabled);
  const conflicts = new Map<string, ResolvedShortcut[]>();
  for (const one of used) {
    const others = used.filter(
      (other) =>
        other !== one &&
        other.keys === one.keys &&
        (other.scope === one.scope ||
          !exclusive.has(other.scope) ||
          !exclusive.has(one.scope)),
    );
    if (others.length > 0) conflicts.set(one.id, others);
  }
  return conflicts;
}

/**
 * The shortcut that the keys run. In a conflict, a fixed one goes first, then
 * one whose keys the person chose, then the order of the list.
 */
export function matchShortcut(
  shortcuts: readonly ResolvedShortcut[],
  scopes: readonly ShortcutScope[],
  currentScope: string | null | undefined,
  keys: string,
): ResolvedShortcut | undefined {
  const found = shortcuts.filter(
    (shortcut) =>
      shortcut.enabled &&
      shortcut.keys === keys &&
      (shortcut.scope === currentScope ||
        !scopes.some(
          ({ id, exclusive }) => exclusive && id === shortcut.scope,
        )),
  );
  return (
    found.find(({ fixed }) => fixed) ??
    found.find((own) => own.keys !== own.defaultKeys) ??
    found[0]
  );
}
