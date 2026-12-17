"use client";

import { useSyncExternalStore } from "react";

/** Play ▼ pin. The triangle tip at (0,0) is the map point. */

function wave(phase: number) {
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = -8.5 + 17 * t;
    const y = -19.5 - 3.6 * Math.sin(Math.PI * t) * Math.sin(t * Math.PI * 6 + phase);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

const REST = wave(0);
const FRAMES = [0, 1, 2, 3, 4, 5, 0].map((k) => wave((k * Math.PI) / 3)).join(";");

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
    <svg viewBox="-17 -30 34 30" aria-hidden="true">
      <path d="M -16 -29 L 16 -29 L 0 0 Z" fill="#1d1d1b" />
      <polyline
        className="location-pin__wave"
        points={REST}
        fill="none"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {reduced ? null : (
          <animate attributeName="points" values={FRAMES} dur="0.5s" repeatCount="indefinite" />
        )}
      </polyline>
    </svg>
  );
}
