import { NextRequest, NextResponse } from "next/server";
import { isInMapBounds } from "@/lib/map-config";

const MAX_PLACES = 8;

type GeoAdminHit = {
  attrs?: {
    label?: string;
    lat?: number;
    lon?: number;
    origin?: string;
  };
};

function plainLabel(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 3) {
    return NextResponse.json({ places: [] });
  }

  const url = new URL("https://api3.geo.admin.ch/rest/services/api/SearchServer");
  url.searchParams.set("searchText", query);
  url.searchParams.set("type", "locations");
  url.searchParams.set("origins", "address,gazetteer");
  // Matches come from all of Switzerland; ask for plenty, keep the Zurich ones.
  url.searchParams.set("limit", "50");
  url.searchParams.set("sr", "4326");

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    return NextResponse.json({ error: "Address search is unavailable" }, { status: 502 });
  }

  const body = (await response.json()) as { results?: GeoAdminHit[] };
  const places = (body.results ?? [])
    .map((hit) => {
      const lat = Number(hit.attrs?.lat);
      const lng = Number(hit.attrs?.lon);
      const label = plainLabel(hit.attrs?.label ?? "");
      if (!label || !Number.isFinite(lat) || !Number.isFinite(lng) || !isInMapBounds(lat, lng)) {
        return null;
      }
      return { label, lat, lng };
    })
    .filter((place): place is { label: string; lat: number; lng: number } => place !== null)
    .slice(0, MAX_PLACES);

  return NextResponse.json({ places });
}
