export const mapConfig = {
  center: {
    lat: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LAT ?? 47.3769),
    lng: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LNG ?? 8.5417),
  },
  zoom: Number(process.env.NEXT_PUBLIC_MAP_ZOOM ?? 12),
  /** Light tilt on the everyday map. */
  pitch: 28,
  /** Stadt bearing from Chreis+ camera config. */
  bearing: -10,
  minZoom: 11.4,
  maxZoom: 18,
  /**
   * Hug the municipality: a thin collar of lake and neighbouring
   * communes, not the whole basin.
   */
  maxBounds: [
    [8.43, 47.312],
    [8.64, 47.443],
  ] as [[number, number], [number, number]],
} as const;

/** Local Protomaps extract (same archive as Chreis+). */
export const basemapStyleUrl = "/karte/basemap-style.json";

export function isInMapBounds(lat: number, lng: number): boolean {
  const [[west, south], [east, north]] = mapConfig.maxBounds;
  return lng >= west && lng <= east && lat >= south && lat <= north;
}
