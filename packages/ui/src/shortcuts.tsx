"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { ConfirmDialog } from "./dialog.js";
import { Switch, TextInput } from "./forms.js";
import { EmptyState, Notice, Panel } from "./layout.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Skeleton } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import {
  isNamedKey,
  isReserved,
  matchShortcut,
  pressedKeys,
  readKeys,
  readPreferences,
  resolveShortcuts,
  shortcutConflicts,
  type ResolvedShortcut,
  type Shortcut,
  type ShortcutPreferences,
  type ShortcutScope,
} from "./shortcut-models.js";
export type {
  ResolvedShortcut,
  Shortcut,
  ShortcutPreferences,
  ShortcutScope,
} from "./shortcut-models.js";

const onApple = () => /^(Mac|iP)/.test(navigator.platform);

const controls = ["button", "checkbox", "color", "file", "image", "radio"].concat(
  ["range", "reset", "submit"],
);
/** Typing here must never run a shortcut by accident. */
function takesText(target: EventTarget | undefined) {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !controls.includes(target.type);
  return (
    target.isContentEditable ||
    target.closest(
      "textarea,select,[role=textbox],[role=searchbox],[role=combobox],[role=spinbutton]",
    ) !== null
  );
}

export type ShortcutKeysProps = {
  shortcuts: readonly Shortcut[];
  scopes: readonly ShortcutScope[];
  /** The exclusive scope that people are in, such as the current page. */
  activeScope?: string | null;
  /** The saved changes of this person. */
  preferences?: ShortcutPreferences | null;
  /** Runs the action. Fixed shortcuts are left to the code that handles them. */
  onShortcut: (id: string) => void;
};
/**
 * Listens for the shortcuts and shows nothing. Mount it once, near the root of
 * your app. It is quiet while a modal is open or people type.
 */
export function ShortcutKeys(props: ShortcutKeysProps) {
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const { shortcuts, scopes, activeScope, preferences, onShortcut } =
        latest.current;
      const keys = pressedKeys(event, onApple());
      const found =
        keys &&
        matchShortcut(
          resolveShortcuts(shortcuts, preferences),
          scopes,
          activeScope,
          keys,
        );
      if (!found || found.fixed) return;
      if (
        takesText(event.composedPath()[0]) &&
        !(found.allowInText && keys.startsWith("mod+"))
      )
        return;
      if (document.querySelector("dialog:modal,[aria-modal=true]")) return;
      // Holding the keys must not reach the browser either.
      event.preventDefault();
      if (!event.repeat) onShortcut(found.id);
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, []);
  return null;
}

export type ShortcutManagerProps = RootProps & {
  shortcuts: readonly Shortcut[];
  /** The groups, in the order they are shown. */
  scopes: readonly ShortcutScope[];
  /** The saved changes of this person. */
  preferences?: ShortcutPreferences | null;
  /**
   * Adds the controls. Save the preferences and pass them back before the
   * promise resolves. Reject to keep the old ones and show an error.
   */
  onSave?: (preferences: ShortcutPreferences) => void | Promise<void>;
  /** Shows placeholders until the preferences are there. */
  isLoading?: boolean;
  /**
   * Shown when the preferences could not be loaded. Nothing can be changed until
   * it is gone, so the saved ones are not replaced.
   */
  error?: ReactNode;
  onRetry?: () => void;
  /** How keys are written. Follows the device by default, once it is known. */
  platform?: "apple" | "other";
  title?: string;
  description?: ReactNode;
  headingLevel?: 1 | 2 | 3 | 4 | 5;
  messages?: MessageOverrides<"ShortcutManager">;
};

const glyphs: Record<string, string> = {
  mod: "⌘",
  alt: "⌥",
  shift: "⇧",
  plus: "+",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
};
const lone = /^(Alt|AltGraph|CapsLock|Control|Fn|Meta|NumLock|Shift)$/;
const never = () => () => {};

type Change = (from: ShortcutPreferences) => ShortcutPreferences;
/** The default is left out, so that a new one in your app still arrives. */
const setKeys =
  ({ id, defaultKeys }: ResolvedShortcut, keys: string | null): Change =>
  (from) => ({
    ...from,
    keys: Object.fromEntries([
      ...Object.entries(from.keys).filter(([other]) => other !== id),
      ...(keys === defaultKeys ? [] : [[id, keys]]),
    ]),
  });
const setUse =
  ({ id }: ResolvedShortcut, use: boolean): Change =>
  (from) => ({
    ...from,
    disabled: from.disabled
      .filter((other) => other !== id)
      .concat(use ? [] : id),
  });
const all =
  (...changes: Change[]): Change =>
  (from) =>
    changes.reduce((preferences, change) => change(preferences), from);

type Problem = "needsModifier" | "reserved" | "unsupported" | "taken" | "fixedKeys";
type Editing = {
  id: string;
  keys: string | null;
  problem?: Problem;
  /** What has the keys now, and the change that moves them. */
  others: ResolvedShortcut[];
  change?: Change;
  message?: string;
};

export function ShortcutManager({
  shortcuts,
  scopes,
  preferences,
  onSave,
  isLoading = false,
  error,
  onRetry,
  platform,
  title,
  description,
  headingLevel = 2,
  messages,
  ...rest
}: ShortcutManagerProps) {
  const { t } = useCopy("ShortcutManager", english.ShortcutManager, messages);
  const id = useId();
  const detected = useSyncExternalStore(never, onApple, () => false);
  const apple = platform ? platform === "apple" : detected;
  const root = useRef<HTMLElement>(null),
    input = useRef<HTMLInputElement>(null),
    refocus = useRef<string | null>(null),
    // Saves run one after another. The last saved state is the next start.
    queue = useRef(Promise.resolve()),
    confirmed = useRef<ShortcutPreferences | null>(null),
    host = useRef({ preferences, onSave });
  const [pending, setPending] = useState<readonly Change[]>([]),
    [editing, setEditing] = useState<Editing | null>(null),
    [failed, setFailed] = useState<string | null>(null),
    [resetting, setResetting] = useState(false),
    [news, setNews] = useState("");
  const name = title ?? t("title");
  const current = all(...pending)(readPreferences(preferences));
  // Rows and conflicts are the same whether or not everything is turned off.
  const resolve = (from: ShortcutPreferences) =>
    resolveShortcuts(shortcuts, { ...from, enabled: true });
  const items = resolve(current);
  const conflicts = shortcutConflicts(items, scopes);
  const editable = !!onSave && !error && !isLoading;
  const customized =
    Object.keys(current.keys).length > 0 || current.disabled.length > 0;

  useEffect(() => {
    host.current = { preferences, onSave };
  });
  useEffect(() => {
    if (refocus.current === null) return;
    const wanted = refocus.current;
    const target = Array.from(
      root.current!.querySelectorAll<HTMLElement>("[data-focus-key]"),
    ).find((node) => node.dataset.focusKey === wanted);
    // An earlier render can get here before the target is there.
    if (!target) return;
    refocus.current = null;
    target.focus();
  });

  const nameOf = (part: string) =>
    part === "mod"
      ? t(apple ? "command" : "ctrl")
      : part === "alt"
        ? t(apple ? "option" : "alt")
        : part === "shift" || part === "plus" || isNamedKey(part)
          ? t(part)
          : part.toUpperCase();
  const spell = (keys: string | null) =>
    keys ? keys.split("+").map(nameOf).join("+") : t("noKeys");
  const labels = (list: readonly ResolvedShortcut[]) =>
    list.map(({ label }) => label).join(", ");

  /** Shows the change at once, and rejects when it could not be saved. */
  function commit(change: Change, message: string) {
    setPending((changes) => [...changes, change]);
    setFailed(null);
    setNews("");
    const saved = queue.current.then(async () => {
      const next = change(
        confirmed.current ?? readPreferences(host.current.preferences),
      );
      await host.current.onSave?.(next);
      confirmed.current = next;
      setNews(message);
    });
    const settled = saved
      .catch(() => {})
      .then(() => {
        if (queue.current === settled) confirmed.current = null;
        setPending((changes) => changes.filter((other) => other !== change));
      });
    queue.current = settled;
    return saved;
  }
  const save = (change: Change, message: string, row = "") =>
    void commit(change, message).catch(() => setFailed(row));

  function close() {
    if (editing) refocus.current = "change " + editing.id;
    setEditing(null);
  }
  /** Saves a change to one shortcut, or asks first when it takes keys away. */
  function propose(item: ResolvedShortcut, change: Change, message: string) {
    const after = resolve(change(current));
    const others = shortcutConflicts(after, scopes).get(item.id) ?? [];
    if (others.length === 0) return save(change, message, item.id);
    refocus.current = "record";
    setFailed(null);
    setEditing({
      id: item.id,
      keys: after.find(({ id }) => id === item.id)!.keys,
      problem: others.some(({ fixed }) => fixed) ? "fixedKeys" : "taken",
      others,
      message,
      change: all(change, ...others.map((other) => setKeys(other, null))),
    });
  }
  function record(event: KeyboardEvent) {
    // Tab still moves the focus, so nobody is stuck here.
    if (!editing || event.target !== input.current || event.key === "Tab")
      return;
    // The keys belong to this field now, also when they run something else.
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat || lone.test(event.key)) return;
    if (event.key === "Escape") return close();
    const item = items.find((one) => one.id === editing.id);
    if (!item) return;
    const pressed = pressedKeys(event, apple);
    const keys = readKeys(pressed);
    if (keys && !isReserved(keys)) {
      close();
      // Choosing keys is a wish to use them, so it turns the shortcut on.
      return propose(
        item,
        all(setKeys(item, keys), setUse(item, true)),
        t("assigned", { label: item.label, keys: spell(keys) }),
      );
    }
    const named = pressed?.split("+").pop();
    setEditing({
      id: item.id,
      others: [],
      keys: keys ?? (named && isNamedKey(named) ? pressed : null),
      problem: keys
        ? "reserved"
        : named && isNamedKey(named)
          ? "needsModifier"
          : "unsupported",
    });
  }
  const recorder = useRef(record);
  useEffect(() => {
    recorder.current = record;
  });
  const recording = editing !== null;
  useEffect(() => {
    if (!recording) return;
    const press = (event: KeyboardEvent) => recorder.current(event);
    window.addEventListener("keydown", press, true);
    return () => window.removeEventListener("keydown", press, true);
  }, [recording]);

  const keysOf = (keys: string | null) =>
    keys ? (
      <span className="nf-keys">
        {keys.split("+").map((part) => {
          const glyph =
            apple || !["mod", "alt", "shift"].includes(part)
              ? glyphs[part]
              : undefined;
          return (
            <kbd key={part} className="nf-key">
              {glyph ? (
                <>
                  <span aria-hidden="true">{glyph}</span>
                  <span className="nf-visually-hidden">{nameOf(part)}</span>
                </>
              ) : (
                nameOf(part)
              )}
            </kbd>
          );
        })}
      </span>
    ) : (
      <span className="nf-supporting">{t("noKeys")}</span>
    );

  function problemText({ problem, keys, others }: Editing) {
    if (problem === "needsModifier")
      return t("needsModifier", {
        keys: spell(keys),
        mod: nameOf("mod"),
        alt: nameOf("alt"),
      });
    if (problem === "reserved") return t("reserved", { keys: spell(keys) });
    if (problem === "taken" || problem === "fixedKeys")
      return t(problem, { keys: spell(keys), others: labels(others) });
    return problem && t(problem);
  }
  const editor = (item: ResolvedShortcut, state: Editing) => {
    const hintId = id + "-hint",
      problemId = id + "-problem";
    const problem = problemText(state);
    return (
      <div
        role="group"
        aria-label={t("changeOf", { label: item.label })}
        className="nf-shortcut-editor"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          close();
        }}
      >
        <TextInput
          ref={input}
          readOnly
          data-focus-key="record"
          aria-label={t("newKeys", { label: item.label })}
          aria-describedby={problem ? `${problemId} ${hintId}` : hintId}
          aria-invalid={problem ? true : undefined}
          placeholder={t("press")}
          value={state.keys ? spell(state.keys) : ""}
        />
        {problem && (
          // A new element for new keys, so each problem is announced.
          <div
            key={state.problem + (state.keys ?? "")}
            id={problemId}
            role="alert"
            className="nf-field-error"
          >
            {problem}
          </div>
        )}
        <div id={hintId} className="nf-supporting">
          {t("pressHint")}
        </div>
        <div className="nf-row">
          <Button size="small" onClick={close}>
            {t("cancel")}
          </Button>
          {state.problem === "taken" && (
            <Button
              size="small"
              tone="primary"
              onClick={() => {
                close();
                save(state.change!, state.message!, item.id);
              }}
            >
              {t("replace")}
            </Button>
          )}
        </div>
      </div>
    );
  };
  const failure = (
    <div role="alert" className="nf-field-error">
      {t("failed")}
    </div>
  );

  const row = (item: ResolvedShortcut) => {
    const labelId = `${id}-${items.indexOf(item)}`;
    const others = conflicts.get(item.id);
    const label = { label: item.label };
    const changed = !item.fixed && item.keys !== item.defaultKeys;
    const change = editable && !item.fixed;
    return (
      <li
        key={item.id}
        aria-labelledby={labelId}
        className="nf-shortcut"
        data-off={!item.enabled || undefined}
      >
        <div className="nf-shortcut-body">
          <span id={labelId} className="nf-shortcut-label">
            {item.label}
          </span>
          {item.description && (
            <div className="nf-supporting">{item.description}</div>
          )}
          {changed && (
            <div className="nf-supporting">
              {t("defaultKeys", { keys: spell(item.defaultKeys) })}
            </div>
          )}
          {others && !item.fixed && (
            <div className="nf-shortcut-conflict">
              {t("sameKeys", { others: labels(others) })}
            </div>
          )}
          {failed === item.id && failure}
        </div>
        {change && editing?.id === item.id ? (
          editor(item, editing)
        ) : (
          <div className="nf-shortcut-controls">
            {keysOf(item.keys)}
            {item.fixed ? (
              <span className="nf-badge">{t("fixed")}</span>
            ) : change ? (
              <>
                {changed && (
                  <Button
                    size="small"
                    aria-label={t("resetOf", label)}
                    onClick={() => {
                      // This button goes away with the change.
                      refocus.current = "change " + item.id;
                      propose(
                        item,
                        setKeys(item, item.defaultKeys),
                        t("wasReset", {
                          ...label,
                          keys: spell(item.defaultKeys),
                        }),
                      );
                    }}
                  >
                    {t("reset")}
                  </Button>
                )}
                <Button
                  size="small"
                  data-focus-key={"change " + item.id}
                  aria-label={t("changeOf", label)}
                  onClick={() => {
                    refocus.current = "record";
                    setFailed(null);
                    setNews("");
                    setEditing({ id: item.id, keys: null, others: [] });
                  }}
                >
                  {t("change")}
                </Button>
                <Switch
                  aria-label={t("use", label)}
                  checked={item.enabled}
                  onChange={(e) =>
                    propose(
                      item,
                      setUse(item, e.target.checked),
                      t(e.target.checked ? "turnedOn" : "turnedOff", label),
                    )
                  }
                />
              </>
            ) : (
              !item.enabled && <span className="nf-badge">{t("off")}</span>
            )}
          </div>
        )}
      </li>
    );
  };

  const known = new Set(scopes.map((scope) => scope.id));
  const groups: ShortcutScope[] = [
    ...scopes,
    ...[...new Set(items.map(({ scope }) => scope))]
      .filter((scope) => !known.has(scope))
      .map((scope) => ({ id: scope, label: scope })),
  ];
  const GroupHeading = `h${(headingLevel + 1) as 2 | 3 | 4 | 5 | 6}` as const;
  return (
    <Panel
      ref={root}
      tabIndex={-1}
      aria-label={name}
      {...rootAttributes(rest, "panel", "nf-shortcuts")}
      aria-busy={isLoading || pending.length > 0 || rest["aria-busy"]}
      title={name}
      description={description}
      headingLevel={headingLevel}
      actions={
        editable &&
        items.length > 0 && (
          <Button
            size="small"
            // Stays focusable when there is nothing to reset.
            aria-disabled={!customized || undefined}
            onClick={() => {
              if (!customized) return;
              setEditing(null);
              setResetting(true);
            }}
          >
            {t("resetAll")}
          </Button>
        )
      }
    >
      <LiveMessage className="nf-visually-hidden">{news}</LiveMessage>
      {!!error && !isLoading && (
        <Notice
          tone="danger"
          role="alert"
          actions={
            onRetry && (
              <Button size="small" onClick={onRetry}>
                {t("retry")}
              </Button>
            )
          }
        >
          {error}
        </Notice>
      )}
      {isLoading ? (
        <div className="nf-shortcut-loading">
          <Skeleton label={t("loading")} />
          <Skeleton />
          <Skeleton />
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={t("empty")} description={t("emptyHint")} />
      ) : (
        <>
          {editable ? (
            <Switch
              label={t("useAll")}
              hint={items.some(({ fixed }) => fixed) && t("useAllHint")}
              checked={current.enabled}
              onChange={(e) => {
                const enabled = e.target.checked;
                save(
                  (from) => ({ ...from, enabled }),
                  t(enabled ? "allOn" : "allOff"),
                );
              }}
            />
          ) : (
            !current.enabled && <Notice>{t("allOff")}</Notice>
          )}
          {failed === "" && failure}
          {conflicts.size > 0 && (
            <Notice tone="warning">{t("conflicts")}</Notice>
          )}
          {groups.map((scope, index) => {
            const own = items.filter((item) => item.scope === scope.id);
            if (own.length === 0) return null;
            const headingId = `${id}-scope-${index}`;
            return (
              <div key={scope.id} className="nf-shortcut-group">
                <div className="nf-shortcut-group-head">
                  <GroupHeading id={headingId}>{scope.label}</GroupHeading>
                  {scope.description && (
                    <div className="nf-supporting">{scope.description}</div>
                  )}
                </div>
                <ul aria-labelledby={headingId}>{own.map(row)}</ul>
              </div>
            );
          })}
        </>
      )}
      {resetting && (
        <ConfirmDialog
          title={t("resetAllTitle")}
          description={t("resetAllDescription")}
          confirmLabel={t("resetAll")}
          cancelLabel={t("cancel")}
          errorMessage={t("failed")}
          onCancel={() => setResetting(false)}
          onConfirm={async () => {
            await commit(
              (from) => ({ ...from, keys: {}, disabled: [] }),
              t("allReset"),
            );
            setResetting(false);
          }}
        />
      )}
    </Panel>
  );
}
