export interface ComponentEntry {
  name: string;
  category?: string;
  boundary: "client" | "universal";
  useWhen: string;
  description?: string;
  example: string;
  props: Record<string, string | string[]>;
  required: string[];
  /** Stable data-nf-part names, with the root first. Absent without a root. */
  styling?: { parts: string[]; ref?: string };
}

export function listComponents(options?: {
  category?: string;
  query?: string;
}): ComponentEntry[];
export function getComponent(name: string): ComponentEntry | undefined;
