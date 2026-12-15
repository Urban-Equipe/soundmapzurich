type IdentifyHit = {
  geometry?: { x?: number; y?: number };
  attributes?: {
    stn_label?: string;
    adr_number?: string;
    zip_label?: string;
  };
};

const cache = new Map<string, string | null>();
const SIZE_M = 80;
const TOLERANCE_PX = 40;

function formatAddress(hit: IdentifyHit): string | null {
  const street = hit.attributes?.stn_label?.trim();
  const number = hit.attributes?.adr_number?.trim();
  const zip = hit.attributes?.zip_label?.trim();
  if (!street) {
    return zip || null;
  }
  const line = number ? `${street} ${number}` : street;
  return zip ? `${line}, ${zip}` : line;
}

async function lookup(easting: number, northing: number): Promise<string | null> {
  const url = new URL("https://api3.geo.admin.ch/rest/services/ech/MapServer/identify");
  url.searchParams.set("geometryType", "esriGeometryPoint");
  url.searchParams.set("geometry", `${easting},${northing}`);
  url.searchParams.set("sr", "2056");
  url.searchParams.set(
    "layers",
    "all:ch.swisstopo.amtliches-gebaeudeadressverzeichnis",
  );
  url.searchParams.set("tolerance", String(TOLERANCE_PX));
  url.searchParams.set(
    "mapExtent",
    `${easting - SIZE_M},${northing - SIZE_M},${easting + SIZE_M},${northing + SIZE_M}`,
  );
  url.searchParams.set("imageDisplay", "100,100,96");
  url.searchParams.set("returnGeometry", "true");

  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    return null;
  }
  const body = (await response.json()) as { results?: IdentifyHit[] };
  const hits = body.results ?? [];
  let best: IdentifyHit | null = null;
  let bestDist = Infinity;
  for (const hit of hits) {
    const x = hit.geometry?.x;
    const y = hit.geometry?.y;
    if (x == null || y == null) {
      continue;
    }
    const dist = (x - easting) ** 2 + (y - northing) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = hit;
    }
  }
  return best ? formatAddress(best) : null;
}

export async function addressForCell(
  cellX: number,
  cellY: number,
): Promise<string | null> {
  const key = `${cellX},${cellY}`;
  if (cache.has(key)) {
    return cache.get(key) ?? null;
  }
  const easting = cellX + 0.5;
  const northing = cellY + 0.5;
  try {
    const address = await lookup(easting, northing);
    cache.set(key, address);
    return address;
  } catch {
    cache.set(key, null);
    return null;
  }
}
