"use client";

import { useState } from "react";
import { TAG_LABELS, TAG_VOCAB, type Tag } from "@/lib/tags";

type Props = {
  recordingId: string;
  tags: Tag[];
  status: string;
  onChange: (tags: Tag[]) => void;
};

export function TagEditor({ recordingId, tags, status, onChange }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (tag: Tag) => {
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
      <div className="flex flex-wrap gap-1">
        {TAG_VOCAB.map((tag) => {
          const active = tags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              disabled={saving}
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
      {status === "pending" ? (
        <p className="mt-1 text-xs text-zinc-400">Suggesting tags…</p>
      ) : null}
      {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}
