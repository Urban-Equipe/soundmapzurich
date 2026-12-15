import type { FilterSpecification, Map as MapLibreMap } from "maplibre-gl";
import { zurichCityMultiPolygon } from "@/lib/stadtkreise";

type CityPoly = ReturnType<typeof zurichCityMultiPolygon>;

const MASK_SOURCE = "outside-zurich";
const MASK_LAYER = "outside-zurich-wash";

const WATER_FILL = "#6b93b0";
const WATER_LINE = "#8eb4cc";
const ROAD_LINE = "#e4e4e4";
const ROAD_CASING = "#d8d8d8";
const PARK_FILL = "#cdd6cc";
export const EXPLORE_PITCH = 52;

const WATER_LAYERS = ["water", "water_stream", "water_river"] as const;
const PARK_LAYERS = ["landuse_park", "landuse_urban_green", "landuse_zoo"] as const;
const ROAD_LAYERS = [
  "roads_other",
  "roads_link",
  "roads_minor_service",
  "roads_minor",
  "roads_major",
  "roads_highway",
  "roads_tunnels_other",
  "roads_tunnels_minor",
  "roads_tunnels_link",
  "roads_tunnels_major",
  "roads_tunnels_highway",
  "roads_bridges_other",
  "roads_bridges_minor",
  "roads_bridges_link",
  "roads_bridges_major",
  "roads_bridges_highway",
] as const;
const CASING_LAYERS = [
  "roads_tunnels_other_casing",
  "roads_tunnels_minor_casing",
  "roads_tunnels_link_casing",
  "roads_tunnels_major_casing",
  "roads_tunnels_highway_casing",
  "roads_minor_service_casing",
  "roads_minor_casing",
  "roads_link_casing",
  "roads_major_casing_late",
  "roads_highway_casing_late",
  "roads_major_casing_early",
  "roads_highway_casing_early",
  "roads_bridges_other_casing",
  "roads_bridges_link_casing",
  "roads_bridges_minor_casing",
  "roads_bridges_major_casing",
  "roads_bridges_highway_casing",
] as const;

function hasLayer(map: MapLibreMap, id: string) {
  return Boolean(map.getLayer(id));
}

function paintLook(
  map: MapLibreMap,
  colors: {
    waterFill: string;
    waterLine: string;
    road: string;
    casing: string;
    park: string;
    roadBlur: number;
  },
) {
  for (const id of WATER_LAYERS) {
    if (!hasLayer(map, id)) {
      continue;
    }
    if (map.getLayer(id)?.type === "fill") {
      map.setPaintProperty(id, "fill-color", colors.waterFill);
    } else {
      map.setPaintProperty(id, "line-color", colors.waterLine);
    }
  }

  for (const id of PARK_LAYERS) {
    if (!hasLayer(map, id)) {
      continue;
    }
    map.setPaintProperty(id, "fill-color", colors.park);
  }

  for (const id of ROAD_LAYERS) {
    if (!hasLayer(map, id)) {
      continue;
    }
    map.setPaintProperty(id, "line-color", colors.road);
    map.setPaintProperty(id, "line-blur", colors.roadBlur);
  }

  for (const id of CASING_LAYERS) {
    if (!hasLayer(map, id)) {
      continue;
    }
    map.setPaintProperty(id, "line-color", colors.casing);
  }
}

const restColors = {
  waterFill: WATER_FILL,
  waterLine: WATER_LINE,
  road: ROAD_LINE,
  casing: ROAD_CASING,
  park: PARK_FILL,
  roadBlur: 0,
};

const PLACE_KIND = {
  places_locality: "locality",
  places_region: "region",
  places_country: "country",
} as const;

function clipPlaceNames(map: MapLibreMap, city: CityPoly) {
  for (const [id, kind] of Object.entries(PLACE_KIND)) {
    if (!hasLayer(map, id)) {
      continue;
    }
    map.setFilter(id, [
      "all",
      ["==", ["get", "kind"], kind],
      ["within", city],
    ] as FilterSpecification);
  }
}

function dropOutsideWash(map: MapLibreMap) {
  if (map.getLayer(MASK_LAYER)) {
    map.removeLayer(MASK_LAYER);
  }
  if (map.getSource(MASK_SOURCE)) {
    map.removeSource(MASK_SOURCE);
  }
}

export function applyMapLook(map: MapLibreMap) {
  if (!map.isStyleLoaded()) {
    map.once("idle", () => applyMapLook(map));
    return;
  }
  dropOutsideWash(map);
  paintLook(map, restColors);
  clipPlaceNames(map, zurichCityMultiPolygon());
}
