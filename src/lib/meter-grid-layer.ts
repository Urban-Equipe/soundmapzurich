import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { cellBounds, latLngToCell, type Cell } from "@/lib/grid";

export type OccupiedCell = Cell & { count: number; latestId?: string };

const SOURCE_ID = "occupied-cells";
const LAYER_ID = "occupied-cells-fill";

function toFeatureCollection(cells: OccupiedCell[]) {
  return {
    type: "FeatureCollection" as const,
    features: cells.map((cell) => {
      const box = cellBounds(cell);
      return {
        type: "Feature" as const,
        properties: {
          x: cell.x,
          y: cell.y,
          count: cell.count,
          latestId: cell.latestId ?? null,
        },
        geometry: {
          type: "Polygon" as const,
          coordinates: [
            [
              [box.west, box.south],
              [box.east, box.south],
              [box.east, box.north],
              [box.west, box.north],
              [box.west, box.south],
            ],
          ],
        },
      };
    }),
  };
}

export function attachOccupiedCells(
  map: MapLibreMap,
  options: {
    onSelect?: (cell: OccupiedCell) => void;
  } = {},
): { refresh: () => void; detach: () => void } {
  const occupied = new Map<string, OccupiedCell>();
  let fetchToken = 0;

  const ensureLayer = () => {
    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: toFeatureCollection([]),
      });
    }
    if (!map.getLayer(LAYER_ID)) {
      map.addLayer({
        id: LAYER_ID,
        type: "fill",
        source: SOURCE_ID,
        paint: {
          "fill-color": "#2563eb",
          "fill-opacity": 0.35,
        },
      });
    }
  };

  const paint = () => {
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    source?.setData(toFeatureCollection([...occupied.values()]));
  };

  const loadCells = () => {
    const bounds = map.getBounds();
    const token = ++fetchToken;
    const params = new URLSearchParams({
      west: String(bounds.getWest()),
      south: String(bounds.getSouth()),
      east: String(bounds.getEast()),
      north: String(bounds.getNorth()),
    });

    void fetch(`/api/recordings?${params}`)
      .then((response) => response.json())
      .then((body: { cells?: OccupiedCell[] }) => {
        if (token !== fetchToken) {
          return;
        }
        occupied.clear();
        for (const cell of body.cells ?? []) {
          occupied.set(`${cell.x},${cell.y}`, cell);
        }
        ensureLayer();
        paint();
      })
      .catch(() => {
        /* Map still works without the API. */
      });
  };

  const onClick = (event: MapMouseEvent) => {
    const cell = latLngToCell(event.lngLat.lat, event.lngLat.lng);
    const occupiedCell = occupied.get(`${cell.x},${cell.y}`);
    if (occupiedCell) {
      options.onSelect?.(occupiedCell);
    }
  };

  const onReady = () => {
    ensureLayer();
    loadCells();
  };

  if (map.loaded()) {
    onReady();
  } else {
    map.once("load", onReady);
  }
  map.on("moveend", loadCells);
  map.on("click", onClick);

  return {
    refresh: loadCells,
    detach: () => {
      map.off("moveend", loadCells);
      map.off("click", onClick);
      if (map.getLayer(LAYER_ID)) {
        map.removeLayer(LAYER_ID);
      }
      if (map.getSource(SOURCE_ID)) {
        map.removeSource(SOURCE_ID);
      }
    },
  };
}
