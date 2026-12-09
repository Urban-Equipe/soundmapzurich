import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { bboxToCellRange, cellRangeSpanMeters } from "@/lib/grid";

const MAX_QUERY_EXTENT_M = 2000;

export async function GET(request: NextRequest) {
  const west = Number(request.nextUrl.searchParams.get("west"));
  const south = Number(request.nextUrl.searchParams.get("south"));
  const east = Number(request.nextUrl.searchParams.get("east"));
  const north = Number(request.nextUrl.searchParams.get("north"));

  if (![west, south, east, north].every(Number.isFinite) || west >= east || south >= north) {
    return NextResponse.json({ error: "Invalid bbox" }, { status: 400 });
  }

  const range = bboxToCellRange({ west, south, east, north });
  const span = cellRangeSpanMeters(range);
  if (span.width > MAX_QUERY_EXTENT_M || span.height > MAX_QUERY_EXTENT_M) {
    return NextResponse.json({ cells: [] });
  }

  const rows = await sql<
    { cell_x: number; cell_y: number; count: string }[]
  >`
    SELECT cell_x, cell_y, COUNT(*)::text AS count
    FROM recordings
    WHERE cell_x BETWEEN ${range.minX} AND ${range.maxX}
      AND cell_y BETWEEN ${range.minY} AND ${range.maxY}
    GROUP BY cell_x, cell_y
  `;

  return NextResponse.json({
    cells: rows.map((row) => ({
      x: row.cell_x,
      y: row.cell_y,
      count: Number(row.count),
    })),
  });
}
