import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
/** Give long code a label, so that people can scroll it with the keyboard. */
export function Code({ text, label }) {
  const [state, set] = useState("");
  return (
    <div className="code">
      <pre
        {...(label && { tabIndex: 0, role: "region", "aria-label": label })}
      >
        {text}
      </pre>
      <button
        aria-label="Copy snippet"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set("Copied");
          } catch {
            set("Select text to copy");
          }
          setTimeout(() => set(""), 2500);
        }}
      >
        {state === "Copied" ? <Check /> : <Copy />}
        <span aria-live="polite">{state}</span>
      </button>
    </div>
  );
}
