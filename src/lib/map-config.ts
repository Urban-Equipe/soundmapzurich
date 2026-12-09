export const mapConfig = {
  center: {
    lat: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LAT ?? 47.3769),
    lng: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LNG ?? 8.5417),
  },
  zoom: Number(process.env.NEXT_PUBLIC_MAP_ZOOM ?? 12),
  /** Same 30° vollbild tilt as Chreis+ (`?karte=voll`). */
  pitch: 30,
  /** Stadt bearing from Chreis+ camera config. */
  bearing: -10,
  minZoom: 10,
  maxZoom: 18,
  /**
   * Crop to the Zurich basin so the map does not roam Europe.
   * Matches the Chreis+ PMTiles extent, with a little padding.
   */
  maxBounds: [
    [8.36, 47.26],
    [8.75, 47.48],
  ] as [[number, number], [number, number]],
} as const;

/** Local Protomaps extract (same archive as Chreis+). */
export const basemapStyleUrl = "/karte/basemap-style.json";
