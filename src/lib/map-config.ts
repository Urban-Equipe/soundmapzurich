export const mapConfig = {
  center: {
    lat: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LAT ?? 47.3769),
    lng: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LNG ?? 8.5417),
  },
  zoom: Number(process.env.NEXT_PUBLIC_MAP_ZOOM ?? 11.6),
  /** Near-isometric, looking north — city in one glance. */
  pitch: 58,
  bearing: 0,
  minZoom: 10.6,
  maxZoom: 18,
  /** Entry crop: Stadt Zürich in one glance (pitched camera). */
  cityBounds: [
    [8.468, 47.338],
    [8.592, 47.418],
  ] as [[number, number], [number, number]],
  /**
   * Hard pan limit a hair outside the entry crop so a pitched
   * camera can still fit the city.
   */
  maxBounds: [
    [8.44, 47.318],
    [8.625, 47.438],
  ] as [[number, number], [number, number]],
} as const;

/** Local Protomaps extract (same archive as Chreis+). */
export const basemapStyleUrl = "/karte/basemap-style.json";

export function isInMapBounds(lat: number, lng: number): boolean {
  const [[west, south], [east, north]] = mapConfig.maxBounds;
  return lng >= west && lng <= east && lat >= south && lat <= north;
}
