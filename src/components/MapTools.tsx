"use client";

import { useEffect, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { MapLayerId } from "@/lib/map-layers";

function LayersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.2 21 7.9l-9 4.7-9-4.7z" fill="currentColor" fillOpacity=".22" />
      <path d="M3.6 12.1 12 16.5l8.4-4.4" />
      <path d="M3.6 16.2 12 20.6l8.4-4.4" />
    </svg>
  );
}

export function MapTools({
  map,
  layer,
  onLayer,
}: {
  map: MapLibreMap | null;
  layer: MapLayerId;
  onLayer: (layer: MapLayerId) => void;
}) {
  const [bearing, setBearing] = useState(0);

  useEffect(() => {
    if (!map) {
      return;
    }
    const sync = () => setBearing(map.getBearing());
    sync();
    map.on("rotate", sync);
    map.on("pitch", sync);
    return () => {
      map.off("rotate", sync);
      map.off("pitch", sync);
    };
  }, [map]);

  return (
    <div className="map-tools">
      <div className="map-glass">
        <button
          type="button"
          className={`map-layers-btn${layer === "satellite" ? " map-layers-btn--on" : ""}`}
          aria-label={layer === "satellite" ? "Show map" : "Show satellite"}
          aria-pressed={layer === "satellite"}
          onClick={() => onLayer(layer === "map" ? "satellite" : "map")}
        >
          <LayersIcon />
        </button>
        <button
          type="button"
          className="map-compass"
          aria-label="Reset north"
          title="North"
          onClick={() =>
            map?.easeTo({ bearing: 0, duration: 600, essential: true })
          }
        >
          <span
            className="map-compass__needle"
            style={{ transform: `rotate(${-bearing}deg)` }}
          >
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <polygon points="16,3 20,16 16,14 12,16" fill="#e11d2e" />
              <polygon points="16,29 20,16 16,18 12,16" fill="#f2f1ee" />
            </svg>
          </span>
        </button>
      </div>
    </div>
  );
}
