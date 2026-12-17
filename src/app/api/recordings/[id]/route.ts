import { unlink } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { canMutate } from "@/lib/owner-auth";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const rows = await sql<
    { file_path: string; edit_token_hash: string | null; user_id: string | null }[]
  >`
    SELECT file_path, edit_token_hash, user_id::text FROM recordings WHERE id = ${id}::uuid
  `;
  const row = rows[0];
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (!canMutate(request, id, row.edit_token_hash, row.user_id)) {
    return NextResponse.json({ error: "not allowed" }, { status: 403 });
  }

  await sql`DELETE FROM recordings WHERE id = ${id}::uuid`;
  const absolute = path.isAbsolute(row.file_path)
    ? row.file_path
    : path.join(/* turbopackIgnore: true */ process.cwd(), row.file_path);
  await unlink(absolute).catch(() => undefined);
  await unlink(
    path.join(/* turbopackIgnore: true */ process.cwd(), "data", "recordings", `${id}.m4a`),
  ).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
