"use client";
import { forwardRef, useId, useRef, useState } from "react";
import type * as english from "./catalog.js";
import type { InboxFolder } from "./inbox-models.js";
import type { Translate } from "./model-messages.js";
import { usePopover } from "./popover.js";
import { Button, type ButtonProps } from "./primitives.js";

export type InboxText = Translate<(typeof english)["Inbox"]>;

const folder = "M2 4.5V13h12V5H8L6.5 3H2v1.5Z";
const icons = {
  inbox: "M2 9.5 4 3h8l2 6.5V13H2V9.5Zm0 0h3.5l1 1.5h3l1-1.5H14",
  sent: "M14 2 7 9M14 2 9.5 14 7 9 2 6.5 14 2Z",
  drafts: "m3 13 .6-2.8 7.2-7.2 2.2 2.2-7.2 7.2L3 13Z",
  starred:
    "m8 2 1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5L8 2Z",
  archive: "M2 3h12v3H2V3Zm1 3v7h10V6M6.5 8.5h3",
  spam: "M8 2 14.5 13h-13L8 2Zm0 4v3.5m0 2v.01",
  trash: "M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.7 6.5V11m2.6-4.5V11",
  folder,
  label: "M2.5 2.5H8l5.5 5.5-5 5-6-5.5v-5Zm3 3v.01",
  attachment:
    "M12.5 7.5 7.8 12.2A3 3 0 0 1 3.6 8l5.3-5.3a2 2 0 0 1 2.8 2.8l-5.2 5.2a1 1 0 0 1-1.4-1.4L9.5 5",
  read: "M2 6.5 8 2.5l6 4V13H2V6.5Zm0 0 6 4 6-4",
  unread: "M2 3.5h12v9H2v-9Zm0 .5 6 4.5L14 4",
  move: folder + "M6 9h4M8.5 7.5 10 9l-1.5 1.5",
  reply: "M6.5 4 2.5 8l4 4M2.5 8H10a3.5 3.5 0 0 1 3.5 3.5v1",
  replyAll: "M9 4 5 8l4 4M5.5 4l-4 4 4 4M5 8h5.5a3.5 3.5 0 0 1 3.5 3.5v1",
  forward: "m9.5 4 4 4-4 4m4-4H6a3.5 3.5 0 0 0-3.5 3.5v1",
  keyboard:
    "M1.5 4h13v8h-13V4ZM4 6.5v.01m2.7-.01v.01m2.6-.01v.01M12 6.5v.01M5 9.5h6",
  back: "M9.5 3.5 5 8l4.5 4.5",
  clear: "m4 4 8 8m0-8-8 8",
  more: "m4.5 6.5 3.5 3.5 3.5-3.5",
};
export type MailIconName = keyof typeof icons;
export function MailIcon({ name }: { name: MailIconName }) {
  return (
    <svg
      aria-hidden="true"
      data-icon={name}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export const folderIcon = ({ role, kind }: InboxFolder): MailIconName =>
  role ?? (kind === "label" ? "label" : "folder");

/** An icon with a tooltip. The label can also say what it acts on. */
export const MailButton = /* @__PURE__ */ forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, "icon"> & { icon: MailIconName; tip: string }
>(function MailButton({ icon, tip, ...rest }, ref) {
  return (
    <Button
      size="small"
      aria-label={tip}
      {...rest}
      ref={ref}
      icon={
        <span className="nf-tip" title={tip}>
          <MailIcon name={icon} />
        </span>
      }
    />
  );
});

/** A menu and not a select, which would move mail on the way to an option. */
export function MoveMenu({
  t,
  targets,
  busy,
  onMove,
}: {
  t: InboxText;
  targets: readonly InboxFolder[];
  busy: boolean;
  onMove: (folder: InboxFolder, trigger: HTMLButtonElement | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  usePopover(open, root, panel, () => setOpen(false));
  return (
    <div
      ref={root}
      className="nf-views"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <MailButton
        ref={trigger}
        icon="move"
        tip={t("move")}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-busy={busy || undefined}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div
          ref={panel}
          id={id}
          role="group"
          aria-label={t("move")}
          className="nf-box nf-views-panel nf-mail-move"
        >
          <ul className="nf-views-list">
            {targets.map((target) => (
              <li key={target.id}>
                <button
                  type="button"
                  onClick={() => {
                    onMove(target, trigger.current);
                    setOpen(false);
                  }}
                >
                  <MailIcon name={folderIcon(target)} />
                  <span>{target.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
