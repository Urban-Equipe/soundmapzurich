import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapLayerMouseEvent,
} from "maplibre-gl";
import { cellCenter, type Cell } from "@/lib/grid";
import { RIPPLE_ICON_ID, rippleImageData } from "@/lib/ripple-icon";

export type OccupiedCell = Cell & {
  count: number;
  latestId?: string;
  playbackGain?: number;
};

const SOURCE_ID = "occupied-cells";
const POINT_LAYER_ID = "occupied-cells-point";
const DOT_LAYER_ID = "occupied-cells-dot";
const DOT_COLOR = "#f0a202";

function toFeatureCollection(cells: OccupiedCell[]) {
  return {
    type: "FeatureCollection" as const,
    features: cells.map((cell) => {
      const center = cellCenter(cell);
      return {
        type: "Feature" as const,
        properties: {
          x: cell.x,
          y: cell.y,
          count: cell.count,
          latestId: cell.latestId ?? null,
          playbackGain: cell.playbackGain ?? 1,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [center.lng, center.lat],
        },
      };
    }),
  };
}

export function attachOccupiedCells(
  map: MapLibreMap,
  options: {
    onSelect?: (cell: OccupiedCell) => void;
    onCells?: (cells: OccupiedCell[]) => void;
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
    if (!map.getLayer(POINT_LAYER_ID) && map.hasImage(RIPPLE_ICON_ID)) {
      map.addLayer({
        id: POINT_LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        layout: {
          "icon-image": RIPPLE_ICON_ID,
          "icon-anchor": "center",
          "icon-size": 1,
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
    }
    if (!map.getLayer(DOT_LAYER_ID) && map.getSource(SOURCE_ID)) {
      map.addLayer({
        id: DOT_LAYER_ID,
        type: "circle",
        source: SOURCE_ID,
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            11,
            3,
            16,
            5,
          ],
          "circle-color": DOT_COLOR,
          "circle-opacity": 0.95,
          "circle-stroke-width": 1.2,
          "circle-stroke-color": "#fff",
          "circle-pitch-alignment": "viewport",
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
        options.onCells?.([...occupied.values()]);
        ensureLayer();
        paint();
      })
      .catch(() => {
        /* Map still works without the API. */
      });
  };

  const onPointClick = (event: MapLayerMouseEvent) => {
    const props = event.features?.[0]?.properties;
    if (!props) {
      return;
    }
    options.onSelect?.({
      x: Number(props.x),
      y: Number(props.y),
      count: Number(props.count),
      latestId: props.latestId || undefined,
      playbackGain: Number(props.playbackGain) || 1,
    });
  };

  const setPointer = () => {
    map.getCanvas().style.cursor = "pointer";
  };
  const clearPointer = () => {
    map.getCanvas().style.cursor = "";
  };

  const onReady = () => {
    if (!map.hasImage(RIPPLE_ICON_ID)) {
      map.addImage(RIPPLE_ICON_ID, rippleImageData(0.32), {
        pixelRatio: 2,
      });
    }
    ensureLayer();
    loadCells();
  };

  if (map.loaded()) {
    onReady();
  } else {
    map.once("load", onReady);
  }
  map.on("moveend", loadCells);
  map.on("click", POINT_LAYER_ID, onPointClick);
  map.on("click", DOT_LAYER_ID, onPointClick);
  map.on("mouseenter", POINT_LAYER_ID, setPointer);
  map.on("mouseleave", POINT_LAYER_ID, clearPointer);
  map.on("mouseenter", DOT_LAYER_ID, setPointer);
  map.on("mouseleave", DOT_LAYER_ID, clearPointer);

  return {
    refresh: loadCells,
    detach: () => {
      map.off("moveend", loadCells);
      map.off("click", POINT_LAYER_ID, onPointClick);
      map.off("click", DOT_LAYER_ID, onPointClick);
      map.off("mouseenter", POINT_LAYER_ID, setPointer);
      map.off("mouseleave", POINT_LAYER_ID, clearPointer);
      map.off("mouseenter", DOT_LAYER_ID, setPointer);
      map.off("mouseleave", DOT_LAYER_ID, clearPointer);
      for (const id of [DOT_LAYER_ID, POINT_LAYER_ID]) {
        if (map.getLayer(id)) {
          map.removeLayer(id);
        }
      }
      if (map.getSource(SOURCE_ID)) {
        map.removeSource(SOURCE_ID);
      }
    },
  };
}
