import { readFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { AUDIO_ROOT } from "@/lib/audio-store";
import { sql } from "@/lib/db";
import { sessionUserId } from "@/lib/owner-auth";
import { zipStore } from "@/lib/zip-store";

export async function GET(request: NextRequest) {
  const userId = sessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Sign in to download your recordings." }, { status: 401 });
  }

  const rows = await sql<{ id: string; file_path: string; created_at: Date }[]>`
    SELECT id::text, file_path, created_at
    FROM recordings
    WHERE user_id = ${userId}::uuid
    ORDER BY created_at ASC
  `;

  const files: { name: string; data: Buffer }[] = [];
  for (const row of rows) {
    const stamp = row.created_at.toISOString().replace(/[:.]/g, "-");
    const m4a = path.join(/* turbopackIgnore: true */ AUDIO_ROOT, `${row.id}.m4a`);
    try {
      files.push({ name: `${stamp}-${row.id}.m4a`, data: await readFile(m4a) });
      continue;
    } catch {
      /* Original upload. */
    }
    const original = path.isAbsolute(row.file_path)
      ? row.file_path
      : path.join(/* turbopackIgnore: true */ process.cwd(), row.file_path);
    try {
      const ext = path.extname(original) || ".webm";
      files.push({ name: `${stamp}-${row.id}${ext}`, data: await readFile(original) });
    } catch {
      /* Skip missing files. */
    }
  }

  const body = zipStore(files);
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="sono-zurich-mine.zip"',
    },
  });
}
