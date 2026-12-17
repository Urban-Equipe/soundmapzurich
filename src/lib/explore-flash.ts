import type { FilterSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { BUILDINGS_3D } from "@/lib/explore-map";

const HEAD_SOURCE = "explore-flash-head";
const TRAIL_SOURCE = "explore-flash-trail";
const TRAIL_LAYER = "explore-flash-trail";
const GLOW_LAYER = "explore-flash-glow";
const HEAD_LAYER = "explore-flash-head";
export const FLASH_LAYERS = [TRAIL_LAYER, GLOW_LAYER, HEAD_LAYER];

const ORANGE = "#f0a202";
const RUN_S = 2.4;
const MAX_PIECES = 8000;
const SNAP = 3e-5;
const TRAIL_OPACITY = 0.55;
const FADE_MS = 900;
const ROAD_KINDS = ["highway", "major_road", "minor_road"];
const WATER_KINDS = ["river", "stream", "canal"];

type Piece = { d: number; coords: [number, number][] };
type Line = [number, number][];

function lines(geometry: GeoJSON.Geometry): Line[] {
  if (geometry.type === "LineString") return [geometry.coordinates as Line];
  if (geometry.type === "MultiLineString") return geometry.coordinates as Line[];
  return [];
}

/** Shortest-path distances from `origin` over streets and rivers, cut into short pieces sorted by distance. */
function buildPieces(map: MapLibreMap, origin: { lng: number; lat: number }, radius: number): Piece[] {
  const kx = 111320 * Math.cos((origin.lat * Math.PI) / 180);
  const ky = 110540;
  const meters = (a: [number, number], b: [number, number]) =>
    Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * ky);
  const o: [number, number] = [origin.lng, origin.lat];

  const ids = new Map<string, number>();
  const pos: [number, number][] = [];
  const adj: { to: number; len: number }[][] = [];
  const seen = new Set<string>();
  const node = (p: [number, number]) => {
    const key = `${Math.round(p[0] / SNAP)},${Math.round(p[1] / SNAP)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = pos.length;
      ids.set(key, id);
      pos.push(p);
      adj.push([]);
    }
    return id;
  };
  let nearestRoad = -1;
  let nearestWater = -1;

  const add = (sourceLayer: string, filter: FilterSpecification) => {
    const water = sourceLayer === "water";
    for (const f of map.querySourceFeatures("basemap", { sourceLayer, filter })) {
      for (const line of lines(f.geometry)) {
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1];
          const b = line[i];
          if (meters(a, o) > radius && meters(b, o) > radius) continue;
          const ia = node(a);
          const ib = node(b);
          if (ia === ib) continue;
          const key = ia < ib ? `${ia}|${ib}` : `${ib}|${ia}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const len = meters(a, b);
          adj[ia].push({ to: ib, len });
          adj[ib].push({ to: ia, len });
          for (const id of [ia, ib]) {
            if (water) {
              if (nearestWater < 0 || meters(pos[id], o) < meters(pos[nearestWater], o)) nearestWater = id;
            } else if (nearestRoad < 0 || meters(pos[id], o) < meters(pos[nearestRoad], o)) {
              nearestRoad = id;
            }
          }
        }
      }
    }
  };
  add("roads", ["all", ["in", ["get", "kind"], ["literal", ROAD_KINDS]], ["!", ["has", "is_tunnel"]]]);
  add("water", ["in", ["get", "kind"], ["literal", WATER_KINDS]]);

  const dist = new Float64Array(pos.length).fill(Infinity);
  const heap: [number, number][] = [];
  const push = (d: number, id: number) => {
    if (d >= dist[id]) return;
    dist[id] = d;
    heap.push([d, id]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  if (nearestRoad >= 0) push(meters(pos[nearestRoad], o), nearestRoad);
  if (nearestWater >= 0) push(meters(pos[nearestWater], o), nearestWater);
  while (heap.length > 0) {
    const [d, id] = pop();
    if (d > dist[id] || d > radius) continue;
    for (const e of adj[id]) push(d + e.len, e.to);
  }

  const pieceM = radius / 60;
  const pieces: Piece[] = [];
  for (const key of seen) {
    const [ia, ib] = key.split("|").map(Number);
    const da = dist[ia];
    const db = dist[ib];
    if (Math.min(da, db) > radius) continue;
    const a = pos[ia];
    const b = pos[ib];
    const len = meters(a, b);
    const n = Math.max(1, Math.ceil(len / pieceM));
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const d = Math.min(da + t0 * len, db + (1 - t1) * len);
      if (d <= radius) pieces.push({ d, coords: [at(t0), at(t1)] });
    }
  }
  pieces.sort((p, q) => p.d - q.d);
  return pieces.slice(0, MAX_PIECES);
}

function collection(features: GeoJSON.Feature[]): GeoJSON.FeatureCollection {
  return { type: "FeatureCollection", features };
}

function feature(piece: Piece, a = 0): GeoJSON.Feature {
  return {
    type: "Feature",
    properties: { a },
    geometry: { type: "LineString", coordinates: piece.coords },
  };
}

/** First index with d > value. */
function upper(pieces: Piece[], value: number) {
  let lo = 0;
  let hi = pieces.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pieces[mid].d <= value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function clear(map: MapLibreMap) {
  for (const id of FLASH_LAYERS) {
    if (map.getLayer(id)) map.removeLayer(id);
  }
  for (const id of [HEAD_SOURCE, TRAIL_SOURCE]) {
    if (map.getSource(id)) map.removeSource(id);
  }
}

/** A pulse racing out from the pin along streets and rivers. Returns a cancel function. */
export function runExploreFlash(map: MapLibreMap, origin: { lng: number; lat: number }): () => void {
  clear(map);
  const radius = Math.min(2500, Math.max(800, 1600 * 2 ** (15 - map.getZoom())));
  const speed = radius / RUN_S;
  const tail = radius * 0.15;
  const pieces = buildPieces(map, origin, radius);
  if (pieces.length === 0) return () => undefined;

  const before = [BUILDINGS_3D, "occupied-cells-point", "occupied-cells-dot"].find(
    (id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none",
  );
  map.addSource(TRAIL_SOURCE, { type: "geojson", data: collection([]) });
  map.addSource(HEAD_SOURCE, { type: "geojson", data: collection([]) });
  map.addLayer(
    {
      id: TRAIL_LAYER,
      type: "line",
      source: TRAIL_SOURCE,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ORANGE,
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2, 16, 4],
        "line-opacity": TRAIL_OPACITY,
      },
    },
    before,
  );
  map.addLayer(
    {
      id: GLOW_LAYER,
      type: "line",
      source: HEAD_SOURCE,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ORANGE,
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 10, 16, 20],
        "line-blur": ["interpolate", ["linear"], ["zoom"], 11, 6, 16, 12],
        "line-opacity": ["interpolate", ["linear"], ["get", "a"], 0, 0.8, 1, 0],
      },
    },
    before,
  );
  map.addLayer(
    {
      id: HEAD_LAYER,
      type: "line",
      source: HEAD_SOURCE,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["interpolate", ["linear"], ["get", "a"], 0, "#fff6dc", 0.3, ORANGE],
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2.5, 16, 5],
        "line-opacity": ["interpolate", ["linear"], ["get", "a"], 0, 1, 1, 0],
      },
    },
    before,
  );

  const head = map.getSource(HEAD_SOURCE) as GeoJSONSource;
  const trail = map.getSource(TRAIL_SOURCE) as GeoJSONSource;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const end = pieces[pieces.length - 1].d + tail;
  const runMs = reduced ? 0 : (end / speed) * 1000;
  const holdMs = reduced ? 1200 : 0;
  let start = 0;
  let lastTrail = 0;
  let trailCount = -1;
  let frame = 0;

  const tick = (now: number) => {
    if (!map.getSource(HEAD_SOURCE) || !map.getLayer(TRAIL_LAYER)) return;
    start ||= now;
    const t = now - start;
    if (t < runMs) {
      const front = (t / 1000) * speed;
      const hi = upper(pieces, front);
      const lo = upper(pieces, front - tail);
      head.setData(collection(pieces.slice(lo, hi).map((p) => feature(p, (front - p.d) / tail))));
      if (now - lastTrail > 100 && lo !== trailCount) {
        trailCount = lo;
        lastTrail = now;
        trail.setData(collection(pieces.slice(0, lo).map((p) => feature(p))));
      }
    } else if (t < runMs + holdMs + FADE_MS) {
      if (trailCount !== pieces.length) {
        trailCount = pieces.length;
        head.setData(collection([]));
        trail.setData(collection(pieces.map((p) => feature(p))));
      }
      const fade = Math.min(1, Math.max(0, (t - runMs - holdMs) / FADE_MS));
      map.setPaintProperty(TRAIL_LAYER, "line-opacity", TRAIL_OPACITY * (1 - fade));
    } else {
      clear(map);
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    try {
      clear(map);
    } catch {
      /* Map already removed. */
    }
  };
}
