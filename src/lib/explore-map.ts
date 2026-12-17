import type {
  ExpressionSpecification,
  FilterSpecification,
  Map as MapLibreMap,
} from "maplibre-gl";
import { zurichCityMultiPolygon } from "@/lib/stadtkreise";

type CityPoly = ReturnType<typeof zurichCityMultiPolygon>;

const MASK_SOURCE = "outside-zurich";
const MASK_LAYER = "outside-zurich-wash";
export const BUILDINGS_3D = "buildings-3d";

/** Isomap-like painted city: warm roofs, deep greens, dark teal water, quiet labels. */
const LAND = "#d6d0c3";
const WATER_FILL = "#3f7682";
const WATER_LINE = "#4f8792";
const ROAD_LINE = "#e9e3d7";
const ROAD_CASING = "#b9b1a2";
const PARK_FILL = "#6f8f4e";
const RAIL = "#8a8478";
export const EXPLORE_PITCH = 64;

const QUIET_LABELS = ["roads_labels_minor", "roads_labels_major"] as const;
const SOFT_LANDUSE = [
  "landuse_hospital",
  "landuse_industrial",
  "landuse_school",
  "landuse_pedestrian",
  "landuse_aerodrome",
  "landuse_runway",
] as const;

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

function paintGround(map: MapLibreMap) {
  if (hasLayer(map, "background")) {
    map.setPaintProperty("background", "background-color", LAND);
  }
  if (hasLayer(map, "earth")) {
    map.setPaintProperty("earth", "fill-color", LAND);
  }
  if (hasLayer(map, "buildings")) {
    map.setPaintProperty("buildings", "fill-opacity", 0);
  }
  for (const id of SOFT_LANDUSE) {
    if (hasLayer(map, id)) {
      map.setPaintProperty(id, "fill-color", LAND);
    }
  }
  if (hasLayer(map, "roads_rail")) {
    map.setPaintProperty("roads_rail", "line-color", RAIL);
  }
  for (const id of QUIET_LABELS) {
    if (hasLayer(map, id)) {
      map.setLayoutProperty(id, "visibility", "none");
    }
  }
  map.setLight({
    anchor: "viewport",
    color: "#fff1dc",
    intensity: 0.42,
    position: [1.4, 215, 38],
  });
}

const BUILDING_HEIGHT: ExpressionSpecification = [
  "case",
  ["has", "height"],
  ["to-number", ["get", "height"]],
  ["has", "levels"],
  ["*", ["to-number", ["get", "levels"]], 3.2],
  11,
];

function ensureBuildings(map: MapLibreMap) {
  if (map.getLayer(BUILDINGS_3D) || !map.getSource("basemap")) {
    return;
  }
  const before =
    ["places_locality", "places_region", "roads_labels_short"].find((id) =>
      hasLayer(map, id),
    ) ?? undefined;
  map.addLayer(
    {
      id: BUILDINGS_3D,
      type: "fill-extrusion",
      source: "basemap",
      "source-layer": "buildings",
      minzoom: 12,
      filter: ["in", "kind", "building", "building_part"],
      paint: {
        "fill-extrusion-color": [
          "interpolate",
          ["linear"],
          BUILDING_HEIGHT,
          0,
          "#efe4d0",
          8,
          "#e6c9a4",
          14,
          "#cf9a72",
          22,
          "#b9886a",
          40,
          "#a7a39b",
        ],
        "fill-extrusion-opacity": 1,
        "fill-extrusion-vertical-gradient": true,
        "fill-extrusion-height": BUILDING_HEIGHT,
        "fill-extrusion-base": [
          "case",
          ["has", "min_height"],
          ["to-number", ["get", "min_height"]],
          0,
        ],
      },
    },
    before,
  );
}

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
  paintGround(map);
  paintLook(map, restColors);
  ensureBuildings(map);
  clipPlaceNames(map, zurichCityMultiPolygon());
}
