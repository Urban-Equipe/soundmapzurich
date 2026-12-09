import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { AUDIO_ROOT } from "@/lib/audio-store";
import {
  ALLOWED_MIME,
  MAX_AUDIO_BYTES,
  MAX_DURATION_MS,
  baseMime,
  extensionForMime,
} from "@/lib/audio-limits";
import { bboxToCellRange, cellRangeSpanMeters, latLngToCell } from "@/lib/grid";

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
    { cell_x: number; cell_y: number; count: string; latest_id: string }[]
  >`
    SELECT
      cell_x,
      cell_y,
      COUNT(*)::text AS count,
      (ARRAY_AGG(id::text ORDER BY created_at DESC))[1] AS latest_id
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
      latestId: row.latest_id,
    })),
  });
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const file = form.get("audio");
  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  const durationMs = Number(form.get("durationMs"));

  if (!(file instanceof File) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "audio, lat and lng are required" }, { status: 400 });
  }
  if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > MAX_DURATION_MS) {
    return NextResponse.json({ error: "duration must be between 1 ms and 30 s" }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "file too large" }, { status: 413 });
  }

  const mime = baseMime(file.type || "audio/webm");
  if (!ALLOWED_MIME.has(mime)) {
    return NextResponse.json({ error: "unsupported audio type" }, { status: 415 });
  }

  const cell = latLngToCell(lat, lng);
  const id = crypto.randomUUID();
  const filename = `${id}.${extensionForMime(mime)}`;
  await mkdir(AUDIO_ROOT, { recursive: true });
  const filePath = path.join(AUDIO_ROOT, filename);
  await writeFile(filePath, Buffer.from(await file.arrayBuffer()));

  const relativePath = path.join("data", "recordings", filename);
  await sql`
    INSERT INTO recordings (id, cell_x, cell_y, duration_ms, mime, file_path)
    VALUES (
      ${id}::uuid,
      ${cell.x},
      ${cell.y},
      ${Math.round(durationMs)},
      ${mime},
      ${relativePath}
    )
  `;

  return NextResponse.json({
    id,
    cell,
    crs: "EPSG:2056",
  });
}
