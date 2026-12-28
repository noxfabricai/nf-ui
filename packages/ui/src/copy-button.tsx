"use client";
import { useState, type ReactNode } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, type ButtonProps } from "./primitives.js";
export type CopyButtonProps = Omit<
  ButtonProps,
  "onClick" | "type" | "children" | "iconEnd"
> & {
  text: string;
  label?: string;
  /** Show only the icon. The label remains the accessible name. */
  iconOnly?: boolean;
  messages?: MessageOverrides<"CopyButton">;
};
const glyphs = {
  copy: "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3",
  copied: "m3 8.5 3.2 3.2L13 4.8",
  failed: "m4 4 8 8M12 4l-8 8",
};
function Glyph({ name }: { name: keyof typeof glyphs }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}
export function CopyButton({
  text,
  label: givenLabel,
  icon,
  iconOnly = false,
  messages,
  ...rest
}: CopyButtonProps) {
  const { t } = useCopy("CopyButton", english.CopyButton, messages);
  const label = givenLabel ?? t("copy");
  const [result, setResult] = useState<"copied" | "failed">();
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }
  const feedback = result && t(result);
  const idleIcon = icon ?? (iconOnly ? <Glyph name="copy" /> : undefined);
  const button = (
    <Button
      data-icon-only={iconOnly || undefined}
      title={iconOnly ? label : undefined}
      {...rest}
      type="button"
      icon={idleIcon != null && result ? <Glyph name={result} /> : idleIcon}
      onClick={copy}
      onBlur={(e) => {
        setResult(undefined);
        rest.onBlur?.(e);
      }}
    >
      {iconOnly ? (
        <span className="nf-visually-hidden">{label}</span>
      ) : (
        <span className="nf-copy-label">
          <span aria-live="polite">{feedback ?? label}</span>
          <span
            aria-hidden="true"
            className="nf-copy-space"
            data-label={label}
          />
        </span>
      )}
    </Button>
  );
  if (!iconOnly) return button;
  // The result sits beside the button so its accessible name never changes.
  return (
    <>
      {button}
      <span className="nf-visually-hidden" role="status">
        {feedback}
      </span>
    </>
  );
}
