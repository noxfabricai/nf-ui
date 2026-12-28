"use client";
import type { MessageAdapter } from "./adapter";
import { MessagePage } from "./MessagePage";
import { MessageSearch } from "./MessageSearch";
import { useSearch } from "./shell/url";

export const readMessageId = (search: string) =>
  new URLSearchParams(search).get("message") ?? "";

/** The message in the URL, or a way to find one. */
export function Messages({ adapter }: { adapter: MessageAdapter }) {
  const id = readMessageId(useSearch());
  return id ? (
    <MessagePage key={id} id={id} adapter={adapter} />
  ) : (
    <MessageSearch adapter={adapter} />
  );
}
