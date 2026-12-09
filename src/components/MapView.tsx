"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { mapConfig } from "@/lib/map-config";

export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let map: import("leaflet").Map | undefined;
    let cancelled = false;

    void import("leaflet").then((leaflet) => {
      if (cancelled || !container) {
        return;
      }

      const L = leaflet.default;
      map = L.map(container).setView(
        [mapConfig.center.lat, mapConfig.center.lng],
        mapConfig.zoom,
      );
      L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19,
        },
      ).addTo(map);
      requestAnimationFrame(() => {
        map?.invalidateSize();
      });
    });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}
