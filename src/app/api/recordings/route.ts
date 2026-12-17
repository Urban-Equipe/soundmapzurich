import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { after, NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  canMutate,
  grantEditCookie,
  hashToken,
  isAdmin,
  newEditToken,
  sessionUserId,
} from "@/lib/owner-auth";
import { allowSave, clientIp } from "@/lib/rate-limit";
import { AUDIO_ROOT } from "@/lib/audio-store";
import {
  MAX_AUDIO_BYTES,
  MAX_DURATION_MS,
  extensionForMime,
  mimeFromUpload,
} from "@/lib/audio-limits";
import { bboxToCellRange, latLngToCell } from "@/lib/grid";
import { addressForCell } from "@/lib/reverse-address";
import { kreisForCell } from "@/lib/stadtkreise";
import { analyzeRecording } from "@/lib/tagger-client";
import { displayTags } from "@/lib/tags";
import { describeDevice, parseUserAgent } from "@/lib/device";

type TagColumns = {
  tags_status: string;
  tags_suggested: string[];
  tags_chosen: string[] | null;
  playback_gain: number | null;
  device_browser: string | null;
  device_os: string | null;
  mic_label: string | null;
  sample_rate: number | null;
};

function tagFields(row: TagColumns) {
  return {
    tags: displayTags(row.tags_suggested, row.tags_chosen),
    tagsSuggested: row.tags_suggested,
    tagsStatus: row.tags_status,
    playbackGain: row.playback_gain ?? 1,
    device: describeDevice({
      browser: row.device_browser,
      os: row.device_os,
      micLabel: row.mic_label,
      sampleRate: row.sample_rate,
    }),
  };
}

function formText(form: FormData, key: string, max: number): string | null {
  const value = form.get(key);
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().slice(0, max);
  return trimmed || null;
}

export async function GET(request: NextRequest) {
  const xParam =
    request.nextUrl.searchParams.get("cellX") ?? request.nextUrl.searchParams.get("x");
  const yParam =
    request.nextUrl.searchParams.get("cellY") ?? request.nextUrl.searchParams.get("y");
  const cellX = Number(xParam);
  const cellY = Number(yParam);
  if (xParam !== null && yParam !== null && Number.isInteger(cellX) && Number.isInteger(cellY)) {
    const clips = await sql<
      ({
        id: string;
        duration_ms: number | null;
        created_at: Date;
        edit_token_hash: string | null;
        user_id: string | null;
      } & TagColumns)[]
    >`
      SELECT id::text, duration_ms, created_at,
        tags_status, tags_suggested, tags_chosen, playback_gain,
        device_browser, device_os, mic_label, sample_rate,
        edit_token_hash, user_id::text
      FROM recordings
      WHERE cell_x = ${cellX} AND cell_y = ${cellY}
      ORDER BY created_at DESC
    `;
    const signedIn = sessionUserId(request);
    return NextResponse.json({
      cell: { x: cellX, y: cellY },
      admin: isAdmin(request),
      recordings: clips.map((clip) => ({
        id: clip.id,
        durationMs: clip.duration_ms,
        createdAt: clip.created_at.toISOString(),
        mine: Boolean(signedIn && clip.user_id === signedIn),
        canEdit: canMutate(request, clip.id, clip.edit_token_hash, clip.user_id),
        ...tagFields(clip),
      })),
    });
  }

  const bboxKeys = ["west", "south", "east", "north"] as const;
  const hasBbox = bboxKeys.some((key) => request.nextUrl.searchParams.has(key));

  if (!hasBbox) {
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");
    const day = /^\d{4}-\d{2}-\d{2}$/;
    if ((from && !day.test(from)) || (to && !day.test(to))) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    const clips = await sql<
      ({
        id: string;
        cell_x: number;
        cell_y: number;
        duration_ms: number | null;
        created_at: Date;
        edit_token_hash: string | null;
        user_id: string | null;
      } & TagColumns)[]
    >`
      SELECT id::text, cell_x, cell_y, duration_ms, created_at,
        tags_status, tags_suggested, tags_chosen, playback_gain,
        device_browser, device_os, mic_label, sample_rate,
        edit_token_hash, user_id::text
      FROM recordings
      WHERE 1 = 1
        ${from ? sql`AND created_at >= (${from}::date AT TIME ZONE 'Europe/Zurich')` : sql``}
        ${to ? sql`AND created_at < ((${to}::date + 1) AT TIME ZONE 'Europe/Zurich')` : sql``}
      ORDER BY created_at DESC
    `;

    const signedIn = sessionUserId(request);
    const recordings = await Promise.all(
      clips.map(async (clip) => {
        const kreis = kreisForCell(clip.cell_x, clip.cell_y);
        const address = await addressForCell(clip.cell_x, clip.cell_y);
        return {
          id: clip.id,
          kreis: kreis?.name ?? "Outside the city",
          knr: kreis?.knr ?? 99,
          address,
          durationMs: clip.duration_ms,
          createdAt: clip.created_at.toISOString(),
          mine: Boolean(signedIn && clip.user_id === signedIn),
          canEdit: canMutate(request, clip.id, clip.edit_token_hash, clip.user_id),
          ...tagFields(clip),
        };
      }),
    );

    return NextResponse.json({ recordings, admin: isAdmin(request) });
  }

  const west = Number(request.nextUrl.searchParams.get("west"));
  const south = Number(request.nextUrl.searchParams.get("south"));
  const east = Number(request.nextUrl.searchParams.get("east"));
  const north = Number(request.nextUrl.searchParams.get("north"));

  if (![west, south, east, north].every(Number.isFinite) || west >= east || south >= north) {
    return NextResponse.json({ error: "Invalid bbox" }, { status: 400 });
  }

  const range = bboxToCellRange({ west, south, east, north });

  const rows = await sql<
    {
      cell_x: number;
      cell_y: number;
      count: string;
      latest_id: string;
      playback_gain: number | null;
    }[]
  >`
    SELECT
      cell_x,
      cell_y,
      COUNT(*)::text AS count,
      (ARRAY_AGG(id::text ORDER BY created_at DESC))[1] AS latest_id,
      (ARRAY_AGG(playback_gain ORDER BY created_at DESC))[1] AS playback_gain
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
      playbackGain: row.playback_gain ?? 1,
    })),
  });
}

export async function POST(request: NextRequest) {
  const userId = sessionUserId(request);
  const limited = allowSave(clientIp(request), Boolean(userId));
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many recordings from this network. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  const form = await request.formData();
  const file = form.get("audio");
  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  const durationMs = Number(form.get("durationMs"));

  if (!(file instanceof File) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "audio, lat and lng are required" }, { status: 400 });
  }
  const duration = Number.isFinite(durationMs)
    ? Math.min(MAX_DURATION_MS, Math.max(1, Math.round(durationMs)))
    : 0;
  if (duration <= 0 || duration > MAX_DURATION_MS) {
    return NextResponse.json({ error: "duration must be between 1 ms and 30 s" }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "file too large" }, { status: 413 });
  }
  if (file.size < 32) {
    return NextResponse.json({ error: "audio file is empty" }, { status: 400 });
  }

  const mime = mimeFromUpload(file);
  if (!mime) {
    return NextResponse.json({ error: "unsupported audio type" }, { status: 415 });
  }

  const userAgent = formText(form, "userAgent", 512) ?? request.headers.get("user-agent");
  const { browser, os } = userAgent ? parseUserAgent(userAgent) : { browser: null, os: null };
  const micLabel = formText(form, "micLabel", 200);
  const rawRate = Number(form.get("sampleRate"));
  const sampleRate =
    Number.isInteger(rawRate) && rawRate >= 4000 && rawRate <= 384000 ? rawRate : null;

  const cell = latLngToCell(lat, lng);
  const id = crypto.randomUUID();
  const editToken = newEditToken();
  const filename = `${id}.${extensionForMime(mime)}`;
  await mkdir(AUDIO_ROOT, { recursive: true });
  const filePath = path.join(/* turbopackIgnore: true */ AUDIO_ROOT, filename);
  await writeFile(filePath, Buffer.from(await file.arrayBuffer()));

  const relativePath = `data/recordings/${filename}`;
  try {
    await sql`
      INSERT INTO recordings (
        id, cell_x, cell_y, duration_ms, mime, file_path, tags_status,
        device_user_agent, device_browser, device_os, mic_label, sample_rate,
        edit_token_hash,
        user_id
      )
      VALUES (
        ${id}::uuid,
        ${cell.x},
        ${cell.y},
        ${duration},
        ${mime},
        ${relativePath},
        'pending',
        ${userAgent},
        ${browser},
        ${os},
        ${micLabel},
        ${sampleRate},
        ${hashToken(editToken)},
        ${userId}
      )
    `;
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    throw error;
  }

  after(() => analyzeRecording(id, filename));

  const response = NextResponse.json({
    id,
    cell,
    crs: "EPSG:2056",
    tagsStatus: "pending",
    canEdit: true,
  });
  grantEditCookie(request, response, id, editToken);
  return response;
}
