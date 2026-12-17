import { readFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { AUDIO_ROOT } from "@/lib/audio-store";
import { sql } from "@/lib/db";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const rows = await sql<{ file_path: string; mime: string | null }[]>`
    SELECT file_path, mime FROM recordings WHERE id = ${id}::uuid
  `;
  const row = rows[0];
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const asDownload = request.nextUrl.searchParams.get("download") === "1";
  const playable = path.join(/* turbopackIgnore: true */ AUDIO_ROOT, `${id}.m4a`);
  try {
    const body = await readFile(playable);
    return rangedResponse(request, body, "audio/mp4", asDownload, `${id}.m4a`);
  } catch {
    /* Serve the original upload if the AAC copy is not ready yet. */
  }

  const original = path.isAbsolute(row.file_path)
    ? row.file_path
    : path.join(/* turbopackIgnore: true */ process.cwd(), row.file_path);
  const body = await readFile(original);
  const ext = path.extname(original) || ".webm";
  return rangedResponse(request, body, row.mime || "audio/webm", asDownload, `${id}${ext}`);
}

function rangedResponse(
  request: NextRequest,
  body: Buffer,
  mime: string,
  asDownload = false,
  filename = "recording",
) {
  const size = body.byteLength;
  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  if (asDownload) {
    headers["Content-Disposition"] = `attachment; filename="${filename}"`;
  }
  const range = request.headers.get("range");
  if (!range) {
    return new NextResponse(new Uint8Array(body), {
      headers: { ...headers, "Content-Length": String(size) },
    });
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) {
    return new NextResponse(new Uint8Array(body), {
      status: 416,
      headers: { ...headers, "Content-Range": `bytes */${size}` },
    });
  }
  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start > end || end >= size) {
    return new NextResponse(null, {
      status: 416,
      headers: { ...headers, "Content-Range": `bytes */${size}` },
    });
  }
  const slice = body.subarray(start, end + 1);
  return new NextResponse(new Uint8Array(slice), {
    status: 206,
    headers: {
      ...headers,
      "Content-Length": String(slice.byteLength),
      "Content-Range": `bytes ${start}-${end}/${size}`,
    },
  });
}
