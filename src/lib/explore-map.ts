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

export const EXPLORE_PITCH = 64;

type Look = {
  land: string;
  waterFill: string;
  waterLine: string;
  road: string;
  casing: string;
  park: string;
  rail: string;
  building: ExpressionSpecification | string;
  light: number;
};

const BUILDING_HEIGHT: ExpressionSpecification = [
  "case",
  ["has", "height"],
  ["to-number", ["get", "height"]],
  ["has", "levels"],
  ["*", ["to-number", ["get", "levels"]], 3.2],
  11,
];

/** Height ramp, muted: cream houses, sand mid-rise, warm grey towers. */
const MUTED_ROOFS: ExpressionSpecification = [
  "interpolate",
  ["linear"],
  BUILDING_HEIGHT,
  0,
  "#f6f2ea",
  10,
  "#efe4d4",
  20,
  "#e6d5c3",
  40,
  "#dcd8d1",
];

/**
 * 1: calm, low-contrast ground, one building tone, clear water/park edges.
 * 2: muted warm roofs by height.
 * 3: white mass, sage parks, teal water.
 */
const LOOKS: Record<"1" | "2" | "3", Look> = {
  "1": {
    land: "#f2f1ed",
    waterFill: "#a7c3cc",
    waterLine: "#b5ccd3",
    road: "#ffffff",
    casing: "#dddbd5",
    park: "#cfd8c4",
    rail: "#c4c1ba",
    building: "#e6e3dc",
    light: 0.22,
  },
  "2": {
    land: "#ebe8e1",
    waterFill: "#94b1b9",
    waterLine: "#a3bcc3",
    road: "#f8f6f1",
    casing: "#d6d1c7",
    park: "#bcc8ad",
    rail: "#bab4a9",
    building: MUTED_ROOFS,
    light: 0.28,
  },
  "3": {
    land: "#eef0ee",
    waterFill: "#7aa7b8",
    waterLine: "#8eb8c6",
    road: "#ffffff",
    casing: "#cfd3cf",
    park: "#b4c4a6",
    rail: "#c2c6c2",
    building: "#f7f6f3",
    light: 0.3,
  },
};

function currentLook(): Look {
  const key =
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("look");
  return LOOKS[key as keyof typeof LOOKS] ?? LOOKS["1"];
}

const QUIET_LABELS = ["roads_labels_minor"] as const;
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

function paintLook(map: MapLibreMap, colors: Look) {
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
    map.setPaintProperty(id, "line-blur", 0);
  }

  for (const id of CASING_LAYERS) {
    if (!hasLayer(map, id)) {
      continue;
    }
    map.setPaintProperty(id, "line-color", colors.casing);
  }
}

function paintGround(map: MapLibreMap, look: Look) {
  if (hasLayer(map, "background")) {
    map.setPaintProperty("background", "background-color", look.land);
  }
  if (hasLayer(map, "earth")) {
    map.setPaintProperty("earth", "fill-color", look.land);
  }
  if (hasLayer(map, "buildings")) {
    map.setPaintProperty("buildings", "fill-opacity", 0);
  }
  for (const id of SOFT_LANDUSE) {
    if (hasLayer(map, id)) {
      map.setPaintProperty(id, "fill-color", look.land);
    }
  }
  if (hasLayer(map, "roads_rail")) {
    map.setPaintProperty("roads_rail", "line-color", look.rail);
  }
  for (const id of QUIET_LABELS) {
    if (hasLayer(map, id)) {
      map.setLayoutProperty(id, "visibility", "none");
    }
  }
  map.setLight({
    anchor: "viewport",
    color: "#fff8ee",
    intensity: look.light,
    position: [1.4, 215, 38],
  });
}

function ensureBuildings(map: MapLibreMap, look: Look) {
  if (map.getLayer(BUILDINGS_3D)) {
    map.setPaintProperty(BUILDINGS_3D, "fill-extrusion-color", look.building);
    return;
  }
  if (!map.getSource("basemap")) {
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
        "fill-extrusion-color": look.building,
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
  const look = currentLook();
  dropOutsideWash(map);
  paintGround(map, look);
  paintLook(map, look);
  ensureBuildings(map, look);
  clipPlaceNames(map, zurichCityMultiPolygon());
}
