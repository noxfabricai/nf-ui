"use client";
import { useState } from "react";
import { Checkbox } from "@noxfabric/ui";
import { Demo } from "./Demo";
import { MailInbox } from "./MailInbox";

export function MailInboxDemo() {
  const [state, setState] = useState({
    fail: false,
    loading: false,
    empty: false,
    compact: false,
  });
  const toggle = (key: keyof typeof state, label: string) => (
    <Checkbox
      label={label}
      checked={state[key]}
      onChange={(e) => setState({ ...state, [key]: e.target.checked })}
    />
  );
  const { compact, ...rest } = state;
  return (
    <Demo
      controls={
        <>
          {toggle("compact", "Two panes")}
          {toggle("fail", "Simulate failures")}
          {toggle("loading", "Simulate loading")}
          {toggle("empty", "Empty mailbox")}
        </>
      }
    >
      <MailInbox {...rest} layout={compact ? "compact" : "auto"} />
    </Demo>
  );
}
