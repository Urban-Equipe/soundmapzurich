import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { canMutate } from "@/lib/owner-auth";
import { displayTags, isTag } from "@/lib/tags";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as { tags?: unknown } | null;
  const tags = body?.tags;
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === "string" && isTag(tag))) {
    return NextResponse.json({ error: "tags must be a list of known tags" }, { status: 400 });
  }
  const chosen = [...new Set(tags as string[])];

  const owner = await sql<{ edit_token_hash: string | null; user_id: string | null }[]>`
    SELECT edit_token_hash, user_id::text FROM recordings WHERE id = ${id}::uuid
  `;
  if (!owner[0]) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (!canMutate(request, id, owner[0].edit_token_hash, owner[0].user_id)) {
    return NextResponse.json({ error: "not allowed" }, { status: 403 });
  }

  const rows = await sql<{ tags_suggested: string[]; tags_chosen: string[] | null }[]>`
    UPDATE recordings SET tags_chosen = ${chosen}
    WHERE id = ${id}::uuid
    RETURNING tags_suggested, tags_chosen
  `;
  const row = rows[0];
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  return NextResponse.json({
    id,
    tags: displayTags(row.tags_suggested, row.tags_chosen),
  });
}
