import type { AriaAttributes, CSSProperties } from "react";

/**
 * What a host can set on the root element of a component, together with data
 * attributes. Semantics that the component owns, such as its role, stay.
 */
export type RootProps = AriaAttributes & {
  id?: string;
  className?: string;
  style?: CSSProperties;
  /** Sets data-testid. */
  testId?: string;
};
type OnlyRoot<T> = T &
  Record<Exclude<keyof T, keyof RootProps | `data-${string}`>, never>;

/**
 * Attributes for a root element. Spread them after the defaults that a host may
 * replace and before the attributes that the component owns. The type rejects
 * props of the component itself, so that none of them reach the page.
 */
export function rootAttributes<T extends RootProps>(
  host: OnlyRoot<T>,
  part: string,
  ownClass = "",
) {
  const { testId, className, ...rest } = host as RootProps;
  return {
    "data-testid": testId,
    ...rest,
    "data-nf-part": part,
    className: [ownClass, className].filter(Boolean).join(" ") || undefined,
  };
}

/** Separates the root attributes from the props of the component. */
export function splitRoot<P extends RootProps>(props: P) {
  const host: Record<string, unknown> = {},
    own: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props))
    (/^(id|className|style|testId|aria-.*|data-.*)$/.test(name) ? host : own)[
      name
    ] = value;
  return [host as RootProps, own as Omit<P, keyof RootProps>] as const;
}
