"use client";

import { useSyncExternalStore } from "react";

/** Lissajous pin. Bottom center of the viewBox (0,0) is the map tip. */

const STEPS = 96;

function curve(phase: number) {
  const pts: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = (i / STEPS) * Math.PI * 2;
    const x = Math.sin(3 * t + phase) * 18;
    const y = -42 + Math.sin(2 * t) * 15;
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

const REST = curve(0);
const MORPH = [REST, curve(1.6), curve(3.1), curve(1.6), REST].join(";");

const reducedQuery = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(reducedQuery);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function WavePin() {
  const reduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  );

  return (
    <svg viewBox="-23 -64 46 64" aria-hidden="true">
      <ellipse cx="0" cy="0" rx="6" ry="2" fill="#1d1d1b" opacity="0.2" />
      <line
        x1="0"
        y1="-24"
        x2="0"
        y2="0"
        stroke="#1d1d1b"
        strokeWidth="1"
        strokeDasharray="2 2"
        opacity="0.5"
      />
      <polyline
        points={REST}
        fill="none"
        stroke="var(--sono-orange)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      >
        {reduced ? null : (
          <animate
            attributeName="points"
            values={MORPH}
            dur="6s"
            repeatCount="indefinite"
          />
        )}
      </polyline>
      <circle cx="0" cy="0" r="2.5" fill="#1d1d1b" />
    </svg>
  );
}
