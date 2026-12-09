"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { mapConfig } from "@/lib/map-config";
import { attachOccupiedCells } from "@/lib/meter-grid-layer";

export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let map: import("leaflet").Map | undefined;
    let detachCells: (() => void) | undefined;
    let cancelled = false;

    void import("leaflet").then((leaflet) => {
      if (cancelled || !container) {
        return;
      }

      const L = leaflet.default;
      map = L.map(container, { maxZoom: 22 }).setView(
        [mapConfig.center.lat, mapConfig.center.lng],
        mapConfig.zoom,
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxNativeZoom: 19,
        maxZoom: 22,
      }).addTo(map);
      detachCells = attachOccupiedCells(map, L);
      requestAnimationFrame(() => {
        map?.invalidateSize();
      });
    });

    return () => {
      cancelled = true;
      detachCells?.();
      map?.remove();
    };
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}
