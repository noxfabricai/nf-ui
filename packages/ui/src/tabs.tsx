"use client";
import {
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type TabItem = {
  id: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
};
export type TabsProps = Omit<
  ComponentPropsWithoutRef<"div">,
  "children" | "onChange" | "defaultValue"
> & {
  /** Names the tab list. */
  label: string;
  items: TabItem[];
  /** Selected tab ID. Omit it to let Tabs keep the selection. */
  value?: string;
  /** First selected tab when value is omitted. Defaults to the first enabled tab. */
  defaultValue?: string;
  onChange?: (id: string) => void;
  testId?: string;
};
/** In-page views. For tabs that change the URL, use NavTabs. */
export function Tabs({
  label,
  items,
  value,
  defaultValue,
  onChange,
  testId,
  className = "",
  ...rest
}: TabsProps) {
  const [local, setLocal] = useState(defaultValue);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const enabled = items.filter((item) => !item.disabled);
  const selected =
    items.find((item) => item.id === (value ?? local)) ?? enabled[0];
  const tabId = (item: TabItem) => id + "-tab-" + items.indexOf(item);
  const panelId = (item: TabItem) => id + "-panel-" + items.indexOf(item);
  function select(item: TabItem) {
    if (item === selected) return;
    setLocal(item.id);
    onChange?.(item.id);
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, item: TabItem) {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const at = enabled.indexOf(item);
    const target = {
      ArrowRight: at + (rtl ? -1 : 1),
      ArrowLeft: at + (rtl ? 1 : -1),
      Home: 0,
      End: enabled.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = enabled[(target + enabled.length) % enabled.length];
    list.current
      ?.querySelectorAll<HTMLButtonElement>("[role=tab]")
      [items.indexOf(next)]?.focus();
    select(next);
  }
  return (
    <div
      data-testid={testId}
      {...rest}
      data-nf-part="tabs"
      className={`nf-tabs ${className}`}
    >
      <div className="nf-tab-list" role="tablist" aria-label={label} ref={list}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="nf-tab"
            id={tabId(item)}
            aria-selected={item === selected}
            aria-controls={item === selected ? panelId(item) : undefined}
            tabIndex={item === selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => select(item)}
            onKeyDown={(event) => navigate(event, item)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {selected && (
        <div
          key={selected.id}
          className="nf-tab-panel"
          role="tabpanel"
          id={panelId(selected)}
          aria-labelledby={tabId(selected)}
          tabIndex={0}
        >
          {selected.content}
        </div>
      )}
    </div>
  );
}
