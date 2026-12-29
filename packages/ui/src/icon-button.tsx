"use client";
import { forwardRef } from "react";
import { Button, type ButtonProps } from "./primitives.js";

const icons = {
  up: "M8 12.5v-9M4 7l4-4 4 4",
  down: "M8 3.5v9M4 9l4 4 4-4",
  remove: "m4 4 8 8M12 4l-8 8",
  show: "M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  hide: "M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM3 13 13 3",
  check: "m3.5 8.5 3 3 6-7",
  more: "m4.5 6.5 3.5 3.5 3.5-3.5",
  sort: "m5 6 3-3 3 3M5 10l3 3 3-3",
  pin: "M5.5 2.5h5L10 7l2 2.5H4L6 7l-.5-4.5ZM8 9.5V14",
  next: "m6.5 4.5 3.5 3.5-3.5 3.5",
  search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM10.5 10.5 14 14",
  edit: "m3 13 .6-2.8 7.2-7.2 2.2 2.2-7.2 7.2L3 13Z",
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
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
/** A compact button with a tooltip. The label also says what it acts on. */
export const IconButton = /* @__PURE__ */ forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, "icon"> & {
    icon: keyof typeof icons;
    tip: string;
    label: string;
  }
>(function IconButton({ icon, tip, label, ...rest }, ref) {
  return (
    <Button
      size="small"
      {...rest}
      ref={ref}
      aria-label={label}
      icon={
        // Here and not on the button, or it is read out after the label.
        <span className="nf-tip" title={tip}>
          <Icon name={icon} />
        </span>
      }
    />
  );
});
