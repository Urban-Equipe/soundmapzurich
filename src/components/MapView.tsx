"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { basemapStyleUrl, isInMapBounds, mapConfig } from "@/lib/map-config";
import { attachOccupiedCells, type OccupiedCell } from "@/lib/meter-grid-layer";
import { ListenDock, type MapClip } from "@/components/ListenDock";
import { PlaceSearch } from "@/components/PlaceSearch";
import { RecordDock } from "@/components/RecordDock";
import { MapTools } from "@/components/MapTools";
import { SiteMasthead } from "@/components/SiteMasthead";
import { WavePin } from "@/components/WavePin";
import { useExploreMix } from "@/hooks/useExploreMix";
import type { AddressPlace } from "@/hooks/usePlaceSearch";
import { cellCenter } from "@/lib/grid";
import type { ExploreSource } from "@/lib/explore-mix";
import { applyMapLook, EXPLORE_PITCH } from "@/lib/explore-map";
import { runExploreFlash } from "@/lib/explore-flash";
import { applyMapLayer, type MapLayerId } from "@/lib/map-layers";
import type { StyleSpecification } from "maplibre-gl";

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
  const [clips, setClips] = useState<MapClip[] | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);
  const [explore, setExplore] = useState(false);
  const [pin, setPin] = useState(mapConfig.center);
  const [occupied, setOccupied] = useState<OccupiedCell[]>([]);
  const [exploreToast, setExploreToast] = useState(false);
  const [layer, setLayer] = useState<MapLayerId>("map");
  const [mapReady, setMapReady] = useState(false);
  const exploreRef = useRef(false);
  const layerRef = useRef(layer);
  exploreRef.current = explore;
  layerRef.current = layer;

  useEffect(() => {
    window.sessionStorage.removeItem("soundmap-chrome");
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
        style: style as unknown as StyleSpecification,
        bounds: mapConfig.cityBounds,
        fitBoundsOptions: {
          padding: { top: 28, bottom: 8, left: 8, right: 8 },
          pitch: mapConfig.pitch,
          bearing: mapConfig.bearing,
        },
        minZoom: mapConfig.minZoom,
        maxZoom: mapConfig.maxZoom,
        pitch: mapConfig.pitch,
        bearing: mapConfig.bearing,
        maxBounds: mapConfig.maxBounds,
        maxPitch: 72,
        renderWorldCopies: false,
        attributionControl: { compact: true },
      });
      map.once("load", () => {
        map.setPitch(mapConfig.pitch);
        map.setBearing(mapConfig.bearing);
        map.fitBounds(mapConfig.cityBounds, {
          padding: { top: 28, bottom: 8, left: 8, right: 8 },
          pitch: mapConfig.pitch,
          bearing: mapConfig.bearing,
          duration: 0,
        });
        const fitted = map.getZoom();
        if (Number.isFinite(fitted)) {
          map.setZoom(fitted + 0.65);
          map.setMinZoom(Math.max(mapConfig.minZoom, map.getZoom() - 0.06));
        }
        applyMapLook(map);
        applyMapLayer(map, layerRef.current);
        setMapReady(true);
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
        setPin({ lat: next.lat, lng: next.lng });
      };
      marker.on("dragstart", () => pinEl.classList.add("location-pin--dragging"));
      marker.on("drag", syncPin);
      marker.on("dragend", () => {
        pinEl.classList.remove("location-pin--dragging");
        syncPin();
      });
      syncPin();

      const occupied = attachOccupiedCells(map, {
        onCells: setOccupied,
        onSelect: (cell: OccupiedCell) => {
          if (exploreRef.current) {
            return;
          }
          setRecordOpen(false);
          void fetch(`/api/recordings?cellX=${cell.x}&cellY=${cell.y}`)
            .then((response) => response.json())
            .then((body: { recordings?: MapClip[] }) => {
              setClips(body.recordings ?? []);
            })
            .catch(() => {
              setClips([]);
            });
        },
      });
      refreshRef.current = occupied.refresh;
      detachCells = occupied.detach;
    })();

    return () => {
      cancelled = true;
      setMapReady(false);
      detachCells?.();
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    applyMapLayer(map, layer);
  }, [layer, mapReady]);

  const goTo = (lat: number, lng: number): string | null => {
    if (!isInMapBounds(lat, lng)) {
      return "That place is outside the Zurich map. Drag the pin or try an address in the city.";
    }
    const lngLat: [number, number] = [lng, lat];
    pinLngLatRef.current = { lat, lng };
    setPin({ lat, lng });
    markerRef.current?.setLngLat(lngLat);
    const map = mapRef.current;
    if (!map) {
      return "The map is still loading. Try again in a moment.";
    }
    try {
      map.flyTo({
        center: lngLat,
        zoom: Math.max(map.getZoom(), 16),
        pitch: exploreRef.current ? EXPLORE_PITCH : mapConfig.pitch,
        bearing: mapConfig.bearing,
        essential: true,
      });
    } catch {
      map.jumpTo({
        center: lngLat,
        zoom: Math.max(map.getZoom(), 16),
      });
    }
    return null;
  };

  const locate = () =>
    new Promise<string | null>((resolve) => {
      if (!window.isSecureContext) {
        resolve("Location needs HTTPS (or localhost). Enter an address instead.");
        return;
      }
      if (!navigator.geolocation) {
        resolve("This browser cannot share a location. Enter an address instead.");
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve(goTo(position.coords.latitude, position.coords.longitude));
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            resolve("Location is blocked. Allow it in the browser, or enter an address.");
            return;
          }
          if (error.code === error.TIMEOUT) {
            resolve("Location timed out. Try again, or enter an address.");
            return;
          }
          resolve("Could not read your location. Enter an address instead.");
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 15000,
        },
      );
    });

  const pickPlace = (place: AddressPlace) => goTo(place.lat, place.lng);

  const exploreSources: ExploreSource[] = useMemo(
    () =>
      occupied
        .filter((cell) => cell.latestId)
        .map((cell) => {
          const center = cellCenter(cell);
          return {
            id: cell.latestId as string,
            lat: center.lat,
            lng: center.lng,
            playbackGain: cell.playbackGain ?? 1,
          };
        }),
    [occupied],
  );

  useExploreMix(explore, pin, exploreSources);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    map.easeTo({
      pitch: explore ? EXPLORE_PITCH : mapConfig.pitch,
      duration: 1100,
    });
    if (!explore) {
      setExploreToast(false);
      return;
    }
    setExploreToast(true);
    const hide = window.setTimeout(() => setExploreToast(false), 3200);
    return () => window.clearTimeout(hide);
  }, [explore]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !explore) {
      return;
    }
    let cancelFlash: (() => void) | undefined;
    const start = () => {
      cancelFlash = runExploreFlash(map, pinLngLatRef.current);
    };
    const wait = window.setTimeout(() => {
      if (map.isMoving()) {
        map.once("moveend", start);
      } else {
        start();
      }
    }, 350);
    return () => {
      window.clearTimeout(wait);
      map.off("moveend", start);
      cancelFlash?.();
    };
  }, [explore, mapReady, pin]);

  const recordProps = {
    getLatLng: () => {
      const live = markerRef.current?.getLngLat();
      return live ? { lat: live.lat, lng: live.lng } : pinLngLatRef.current;
    },
    onLocate: locate,
    onPickPlace: pickPlace,
    onSaved: () => {
      refreshRef.current();
      setRecordOpen(false);
    },
    onCollapse: () => setRecordOpen(false),
  };

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="map-canvas h-full w-full" />
      <div
        ref={pinRef}
        className={`location-pin${explore ? " location-pin--explore" : ""}`}
        aria-label="Aufnahmeort, ziehen"
      >
        <WavePin />
      </div>
      <div className="explore-veil" aria-hidden="true" />
      <SiteMasthead overlay explore={explore} />
      <MapTools
        map={mapReady ? mapRef.current : null}
        layer={layer}
        onLayer={setLayer}
      />
      {!recordOpen ? <PlaceSearch onPickPlace={pickPlace} /> : null}
      {exploreToast ? (
        <p className="explore-toast">Explore mode — drag the pin.</p>
      ) : null}

      {clips && clips.length > 0 ? (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 z-50 w-[min(24rem,calc(100%-1.5rem))] -translate-x-1/2">
          <ListenDock
            clips={clips}
            onClose={() => setClips(null)}
            onDeleted={(id) => {
              refreshRef.current();
              setClips((list) => {
                const next = (list ?? []).filter((clip) => clip.id !== id);
                return next.length > 0 ? next : null;
              });
            }}
          />
        </div>
      ) : recordOpen ? (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 z-[60] w-[min(24rem,calc(100%-1.5rem))] -translate-x-1/2">
          <RecordDock {...recordProps} />
        </div>
      ) : null}

      {!recordOpen ? (
        <>
          <div className="explore-toggle">
            <button
              type="button"
              className={`explore-toggle__btn ${
                explore ? "explore-toggle__btn--on" : "explore-toggle__btn--off"
              }`}
              aria-pressed={explore}
              aria-describedby="explore-mode-hint"
              onClick={() => {
                setClips(null);
                setRecordOpen(false);
                setExplore((value) => !value);
              }}
            >
              {explore ? "Exploring" : "Explore"}
            </button>
            <div className="explore-toggle__hint" id="explore-mode-hint" role="tooltip">
              <p className="explore-toggle__title">Explore mode</p>
              <p className="explore-toggle__copy">
                Drag the pin. Up to three nearby recordings mix by distance, with a
                quiet bed so the city never goes silent.{" "}
                {explore ? "Click to leave." : "Click to enter."}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={`rec-fab${explore ? " rec-fab--quiet" : ""}`}
            onClick={() => {
              setExplore(false);
              setClips(null);
              setRecordOpen(true);
            }}
          >
            Rec
          </button>
        </>
      ) : null}
    </div>
  );
}
