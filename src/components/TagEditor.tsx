"use client";

import { useState } from "react";
import { TAG_LABELS, TAG_VOCAB, type Tag } from "@/lib/tags";

type Props = {
  recordingId: string;
  tags: Tag[];
  status: string;
  canEdit: boolean;
  onChange: (tags: Tag[]) => void;
};

export function TagEditor({
  recordingId,
  tags,
  status,
  canEdit,
  onChange,
}: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (tag: Tag) => {
    if (!canEdit) {
      return;
    }
    const next = tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag];
    const previous = tags;
    onChange(next);
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/recordings/${recordingId}/tags`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: next }),
      });
      if (!response.ok) {
        throw new Error();
      }
    } catch {
      onChange(previous);
      setError("Could not save tags.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2">
      <p className="mb-1.5 text-xs leading-snug text-zinc-500">
        After save, a model suggests what the clip sounds like. Several tags
        can be on at once.
        {canEdit
          ? " You recorded this (or you are admin), so you can add, remove, or delete."
          : " Only the person who recorded this can change tags or delete it."}
        {status === "pending" ? " Suggestions are still running…" : null}
        {status === "failed"
          ? " Automatic suggestions failed; tags can still be set by hand if you own the clip."
          : null}
      </p>
      <div className="flex flex-wrap gap-1">
        {TAG_VOCAB.map((tag) => {
          const active = tags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              disabled={saving || !canEdit}
              aria-pressed={active}
              className={`rounded-full border px-2 py-0.5 text-xs ${
                active
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 text-zinc-500"
              }`}
              onClick={() => void toggle(tag)}
            >
              {TAG_LABELS[tag]}
            </button>
          );
        })}
      </div>
      {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}
