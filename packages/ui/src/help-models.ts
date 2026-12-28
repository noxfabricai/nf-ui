import type { ReactNode } from "react";

export type HelpExample = {
  id: string;
  /** Says what the code does. Also names its copy button. */
  label: string;
  code: string;
};
export type HelpSection = {
  /** Unique in its topic. A deep link names it. */
  id: string;
  title: string;
  content?: ReactNode;
  examples?: readonly HelpExample[];
  /** The same section in your documentation. Unsafe URLs are not linked. */
  href?: string;
};
export type HelpTopic = {
  /** Unique among the topics. A deep link names it. */
  id: string;
  title: string;
  summary?: ReactNode;
  /**
   * Paths of the pages that this topic explains. "*" stands for one segment,
   * and "**" at the end for any number of them.
   */
  routes?: readonly string[];
  content?: ReactNode;
  examples?: readonly HelpExample[];
  sections?: readonly HelpSection[];
  /** IDs of other topics. */
  related?: readonly string[];
  /** The full page in your documentation. Unsafe URLs are not linked. */
  href?: string;
};
/** A deep link to a topic, or to one of its sections. */
export type HelpTarget = { topic: string; section?: string };

const segments = (path: string) =>
  path
    .replace(/[?#][\s\S]*$/, "")
    .split("/")
    .filter(Boolean);

/** One digit for each segment. Digits that sort higher match more closely. */
function closeness(pattern: string, route: readonly string[]) {
  const parts = segments(pattern);
  let digits = "";
  for (const [i, part] of parts.entries()) {
    if (part === "**" && i === parts.length - 1) return digits + "1";
    if (i >= route.length) return "";
    if (part === route[i]) digits += "3";
    else if (part === "*") digits += "2";
    else return "";
  }
  return parts.length === route.length ? digits + "4" : "";
}
/**
 * The topic whose routes match a path most closely, or undefined. The query,
 * the hash and a trailing slash are ignored. The first topic wins a tie.
 */
export function findHelpTopic(
  topics: readonly HelpTopic[],
  route: string,
): HelpTopic | undefined {
  const path = segments(route);
  let found: HelpTopic | undefined;
  let best = "";
  for (const topic of topics)
    for (const pattern of topic.routes ?? []) {
      const digits = closeness(pattern, path);
      if (digits > best) {
        best = digits;
        found = topic;
      }
    }
  return found;
}
