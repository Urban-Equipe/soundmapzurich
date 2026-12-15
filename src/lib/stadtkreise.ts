import { cellCenter } from "@/lib/grid";
import stadtkreise from "@/lib/stadtkreise.json";

export type Stadtkreis = {
  knr: number;
  name: string;
};

type Ring = number[][];

function pointInRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i]?.[0] ?? 0;
    const yi = ring[i]?.[1] ?? 0;
    const xj = ring[j]?.[0] ?? 0;
    const yj = ring[j]?.[1] ?? 0;
    const hit =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (hit) {
      inside = !inside;
    }
  }
  return inside;
}

export function kreisForLngLat(lng: number, lat: number): Stadtkreis | null {
  for (const kreis of stadtkreise.kreise) {
    for (const ring of kreis.rings as Ring[]) {
      if (pointInRing(lng, lat, ring)) {
        return { knr: kreis.knr, name: kreis.name };
      }
    }
  }
  return null;
}

export function kreisForCell(cellX: number, cellY: number): Stadtkreis | null {
  const { lat, lng } = cellCenter({ x: cellX, y: cellY });
  return kreisForLngLat(lng, lat);
}

export function zurichCityMultiPolygon(): {
  type: "MultiPolygon";
  coordinates: number[][][][];
} {
  return {
    type: "MultiPolygon",
    coordinates: stadtkreise.kreise.map((kreis) => kreis.rings as number[][][]),
  };
}
