"use client";
import { useState } from "react";
import { Button, type ButtonProps } from "./primitives.js";
export type CopyButtonProps = Omit<
  ButtonProps,
  "onClick" | "type" | "children"
> & { text: string; label?: string };
export function CopyButton({ text, label = "Copy", ...rest }: CopyButtonProps) {
  const [feedback, setFeedback] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
  }
  return (
    <Button
      {...rest}
      type="button"
      onClick={copy}
      onBlur={(e) => {
        setFeedback("");
        rest.onBlur?.(e);
      }}
    >
      <span aria-live="polite">{feedback || label}</span>
    </Button>
  );
}
