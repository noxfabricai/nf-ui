import type { ReactNode } from "react";

/**
 * A polite announcement. Keep it mounted and change its text.
 *
 * It is a div with aria-live and not role="status": Orca drops the text of a
 * status role when other content appears within a tenth of a second, which is
 * the usual case, such as a toast with its buttons. It never drops this one.
 */
export function LiveMessage({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div aria-live="polite" aria-atomic="true" className={className}>
      {children}
    </div>
  );
}
