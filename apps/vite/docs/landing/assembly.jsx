import React, { useEffect, useRef } from "react";

const slashes = [0, 1, 2].map((i) => (
  <path key={i} d={`M${74 + i * 38} 62h26l-30 96h-26Z`} />
));
/** What each layer shows, from the bottom one to the top one. */
const layers = [
  {
    label: "Theme tokens",
    art: (
      <>
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} className="fine" d={`M${20 * i + 10} 0V220M0 ${20 * i + 10}H220`} />
        ))}
        {[0.12, 0.3, 0.5, 0.72, 1].map((opacity, i) => (
          <rect key={i} x={30 + i * 34} y="170" width="24" height="24" fill="currentColor" opacity={opacity} />
        ))}
      </>
    ),
  },
  {
    label: "Components",
    art: (
      <>
        <rect x="20" y="20" width="84" height="26" rx="4" fill="currentColor" stroke="none" />
        <rect x="114" y="20" width="86" height="26" rx="4" />
        <rect x="20" y="60" width="180" height="140" rx="4" />
        <path d="M20 88H200M20 116H200M20 144H200M20 172H200M84 60V200M148 60V200" />
      </>
    ),
  },
  {
    label: "Workflows",
    art: (
      <>
        <path className="fine" d="M20 20V200M65 20V200M110 20V200M155 20V200M200 20V200" />
        {[
          [20, 180],
          [32, 48],
          [62, 72],
          [98, 90, true],
          [150, 38, true],
        ].map(([x, width, active], i) => (
          <rect
            key={i}
            className={active ? "signal" : undefined}
            x={x}
            y={30 + i * 34}
            width={width}
            height="18"
            fill="currentColor"
            stroke="none"
          />
        ))}
      </>
    ),
  },
  { label: "Your console", art: <g fill="currentColor" stroke="none">{slashes}</g> },
];

/** The stacked layers of the logo as real planes. CSS moves them on scroll. */
export function Assembly() {
  const root = useRef(null);
  useEffect(() => {
    const element = root.current;
    const hero = element.closest(".hero");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function turn(event) {
      if (calm.matches || event.pointerType !== "mouse" || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        element.style.setProperty("--turn", event.clientX / innerWidth - 0.5);
        element.style.setProperty("--tip", event.clientY / innerHeight - 0.5);
      });
    }
    hero.addEventListener("pointermove", turn);
    return () => {
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", turn);
    };
  }, []);
  return (
    <div className="assembly" ref={root} aria-hidden="true">
      <div className="planes">
        {layers.map(({ label, art }, i) => (
          <div className="plane" key={label} style={{ "--i": i }}>
            <svg viewBox="0 0 220 220">{art}</svg>
            <i />
            <i />
          </div>
        ))}
      </div>
      {layers.map(({ label }, i) => (
        <span className="layer-label" key={label} style={{ "--i": i }}>
          {label}
        </span>
      ))}
    </div>
  );
}
