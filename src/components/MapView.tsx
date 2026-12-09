"use client";

import { useEffect, useRef } from "react";
import { basemapStyleUrl, mapConfig } from "@/lib/map-config";
import { attachOccupiedCells, type OccupiedCell } from "@/lib/meter-grid-layer";
import { RecordDock } from "@/components/RecordDock";

let pmtilesRegistered = false;

async function registerPmtiles(maplibregl: typeof import("maplibre-gl")) {
  if (pmtilesRegistered) {
    return;
  }
  const { Protocol } = await import("pmtiles");
  const protocol = new Protocol();
  maplibregl.addProtocol("pmtiles", protocol.tile);
  pmtilesRegistered = true;
}

export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const markerRef = useRef<import("maplibre-gl").Marker | null>(null);
  const refreshRef = useRef<() => void>(() => undefined);
  const pinLngLatRef = useRef({
    lat: mapConfig.center.lat,
    lng: mapConfig.center.lng,
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const pinEl = pinRef.current;
    if (!container || !pinEl) {
      return;
    }

    let cancelled = false;
    let detachCells: (() => void) | undefined;

    void (async () => {
      const maplibregl = await import("maplibre-gl");
      await import("maplibre-gl/dist/maplibre-gl.css");
      if (cancelled || !container) {
        return;
      }

      maplibregl.setWorkerUrl("/maplibre-gl-csp-worker.js");
      await registerPmtiles(maplibregl);

      const style = (await fetch(basemapStyleUrl).then((r) => r.json())) as {
        sources: { basemap: { url: string } };
      };
      style.sources.basemap.url = `pmtiles://${window.location.origin}/karte/basemap.pmtiles`;

      const map = new maplibregl.Map({
        container,
        style,
        center: [mapConfig.center.lng, mapConfig.center.lat],
        zoom: mapConfig.zoom,
        minZoom: mapConfig.minZoom,
        maxZoom: mapConfig.maxZoom,
        pitch: mapConfig.pitch,
        bearing: mapConfig.bearing,
        maxBounds: mapConfig.maxBounds,
        maxPitch: 60,
        renderWorldCopies: false,
        attributionControl: true,
      });
      map.addControl(
        new maplibregl.NavigationControl({
          showCompass: false,
          visualizePitch: true,
        }),
        "top-right",
      );
      map.once("load", () => {
        map.setPitch(mapConfig.pitch);
        map.setBearing(mapConfig.bearing);
      });
      mapRef.current = map;

      const marker = new maplibregl.Marker({
        element: pinEl,
        anchor: "bottom",
        draggable: true,
      })
        .setLngLat([mapConfig.center.lng, mapConfig.center.lat])
        .addTo(map);
      markerRef.current = marker;

      const syncPin = () => {
        const next = marker.getLngLat();
        pinLngLatRef.current = { lat: next.lat, lng: next.lng };
      };
      marker.on("drag", syncPin);
      marker.on("dragend", syncPin);
      syncPin();

      const occupied = attachOccupiedCells(map, {
        onSelect: (cell: OccupiedCell) => {
          if (!cell.latestId) {
            return;
          }
          if (!audioRef.current) {
            audioRef.current = new Audio();
          }
          audioRef.current.src = `/api/recordings/${cell.latestId}/audio`;
          void audioRef.current.play();
        },
      });
      refreshRef.current = occupied.refresh;
      detachCells = occupied.detach;
    })();

    return () => {
      cancelled = true;
      detachCells?.();
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      audioRef.current?.pause();
    };
  }, []);

  const locate = () => {
    if (!navigator.geolocation) {
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      const lngLat: [number, number] = [
        position.coords.longitude,
        position.coords.latitude,
      ];
      pinLngLatRef.current = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
      markerRef.current?.setLngLat(lngLat);
      mapRef.current?.flyTo({
        center: lngLat,
        zoom: Math.max(mapRef.current.getZoom(), 16),
        pitch: mapConfig.pitch,
        bearing: mapConfig.bearing,
      });
    });
  };

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="map-canvas h-full w-full" />
      <div ref={pinRef} className="location-pin" aria-label="Aufnahmeort, ziehen">
        <span className="location-pin__dot" />
      </div>
      <RecordDock
        getLatLng={() => {
          const live = markerRef.current?.getLngLat();
          return live
            ? { lat: live.lat, lng: live.lng }
            : pinLngLatRef.current;
        }}
        onLocate={locate}
        onSaved={() => refreshRef.current()}
      />
    </div>
  );
}
