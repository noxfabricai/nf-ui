import type { ReactNode } from "react";

/**
 * A component with controls that belong to the demo and not to the component.
 * The docs draw the frame of the preview around the component only.
 */
export function Demo({
  controls,
  children,
}: {
  controls: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="demo nf-stack">
      <div className="nf-row" role="group" aria-label="Demo controls">
        {controls}
      </div>
      <div className="demo-frame">
        <div className="wide nf-stack">{children}</div>
      </div>
    </div>
  );
}
