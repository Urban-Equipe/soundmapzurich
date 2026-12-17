import type { Map as MapLibreMap } from "maplibre-gl";
import { FLASH_LAYERS } from "@/lib/explore-flash";

export type MapLayerId = "map" | "satellite";

export const SAT_SOURCE = "swissimage";
export const SAT_LAYER = "swissimage";

const SAT_TILES =
  "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg";

const KEEP_VISIBLE = new Set([
  SAT_LAYER,
  "occupied-cells-point",
  "occupied-cells-dot",
  ...FLASH_LAYERS,
]);

export function applyMapLayer(map: MapLibreMap, layer: MapLayerId) {
  if (!map.isStyleLoaded()) {
    map.once("idle", () => applyMapLayer(map, layer));
    return;
  }

  const satellite = layer === "satellite";

  if (satellite && !map.getSource(SAT_SOURCE)) {
    map.addSource(SAT_SOURCE, {
      type: "raster",
      tiles: [SAT_TILES],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© swisstopo",
    });
  }

  if (satellite && !map.getLayer(SAT_LAYER) && map.getSource(SAT_SOURCE)) {
    const before = map.getLayer("occupied-cells-point")
      ? "occupied-cells-point"
      : map.getLayer("occupied-cells-dot")
        ? "occupied-cells-dot"
        : undefined;
    map.addLayer(
      {
        id: SAT_LAYER,
        type: "raster",
        source: SAT_SOURCE,
      },
      before,
    );
  }

  if (map.getLayer(SAT_LAYER)) {
    map.setLayoutProperty(
      SAT_LAYER,
      "visibility",
      satellite ? "visible" : "none",
    );
  }

  for (const styleLayer of map.getStyle().layers ?? []) {
    if (KEEP_VISIBLE.has(styleLayer.id)) {
      continue;
    }
    if (
      styleLayer.type === "fill" ||
      styleLayer.type === "line" ||
      styleLayer.type === "background" ||
      styleLayer.type === "fill-extrusion"
    ) {
      map.setLayoutProperty(
        styleLayer.id,
        "visibility",
        satellite ? "none" : "visible",
      );
    }
  }
}
