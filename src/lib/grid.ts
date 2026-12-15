import proj4 from "proj4";

/**
 * Canonical grid for storage and science.
 *
 * CRS: EPSG:2056 (CH1903+ / LV95), axis units metres.
 * Cell: 1 m × 1 m, integer indices, origin at LV95 (0, 0).
 * cell_x = floor(E), cell_y = floor(N). The cell polygon is
 * [cell_x, cell_y] → [cell_x+1, cell_y+1] (southwest-inclusive, northeast-exclusive).
 * WGS84 (EPSG:4326) is only a display / GPS input CRS; it is not the analysis CRS.
 */
const LV95 =
  "+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs +type=crs";

proj4.defs("EPSG:2056", LV95);

export const GRID_SPEC = {
  crs: "EPSG:2056",
  crsName: "CH1903+ / LV95",
  cellSizeMetres: 1,
  origin: "southwest corner of each cell, in CRS metres",
  x: "easting (cell_x)",
  y: "northing (cell_y)",
} as const;

export const CELL_SIZE_M = GRID_SPEC.cellSizeMetres;

export type Cell = {
  x: number;
  y: number;
};

export type Bbox = {
  west: number;
  south: number;
  east: number;
  north: number;
};

export type CellRange = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export function latLngToCell(lat: number, lng: number): Cell {
  const [easting, northing] = proj4("EPSG:4326", "EPSG:2056", [lng, lat]);
  return {
    x: Math.floor(easting / CELL_SIZE_M),
    y: Math.floor(northing / CELL_SIZE_M),
  };
}

export function cellSouthWest(cell: Cell): { lat: number; lng: number } {
  const [lng, lat] = proj4("EPSG:2056", "EPSG:4326", [
    cell.x * CELL_SIZE_M,
    cell.y * CELL_SIZE_M,
  ]);
  return { lat, lng };
}

export function cellCenter(cell: Cell): { lat: number; lng: number } {
  const box = cellBounds(cell);
  return {
    lat: (box.south + box.north) / 2,
    lng: (box.west + box.east) / 2,
  };
}

export function cellBounds(cell: Cell): Bbox {
  const sw = cellSouthWest(cell);
  const ne = cellSouthWest({ x: cell.x + 1, y: cell.y + 1 });
  return {
    west: sw.lng,
    south: sw.lat,
    east: ne.lng,
    north: ne.lat,
  };
}

export function bboxToCellRange(bbox: Bbox): CellRange {
  const corners: Cell[] = [
    latLngToCell(bbox.south, bbox.west),
    latLngToCell(bbox.south, bbox.east),
    latLngToCell(bbox.north, bbox.west),
    latLngToCell(bbox.north, bbox.east),
  ];
  return {
    minX: Math.min(...corners.map((cell) => cell.x)),
    maxX: Math.max(...corners.map((cell) => cell.x)),
    minY: Math.min(...corners.map((cell) => cell.y)),
    maxY: Math.max(...corners.map((cell) => cell.y)),
  };
}

export function metresBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const [e1, n1] = proj4("EPSG:4326", "EPSG:2056", [a.lng, a.lat]);
  const [e2, n2] = proj4("EPSG:4326", "EPSG:2056", [b.lng, b.lat]);
  return Math.hypot(e1 - e2, n1 - n2);
}

export function cellRangeSpanMeters(range: CellRange): {
  width: number;
  height: number;
} {
  return {
    width: (range.maxX - range.minX + 1) * CELL_SIZE_M,
    height: (range.maxY - range.minY + 1) * CELL_SIZE_M,
  };
}
