import { readFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(
  _request: NextRequest,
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

  const absolute = path.isAbsolute(row.file_path)
    ? row.file_path
    : path.join(/* turbopackIgnore: true */ process.cwd(), row.file_path);
  const body = await readFile(absolute);

  return new NextResponse(body, {
    headers: {
      "Content-Type": row.mime || "audio/webm",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
