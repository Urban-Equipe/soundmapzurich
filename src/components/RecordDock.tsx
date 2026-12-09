"use client";

import { useState } from "react";
import { useRecorder } from "@/hooks/useRecorder";
import { MAX_DURATION_MS } from "@/lib/audio-limits";

type Props = {
  getLatLng: () => { lat: number; lng: number };
  onLocate: () => void;
  onSaved: () => void;
};

function formatMs(ms: number): string {
  const total = Math.min(MAX_DURATION_MS, Math.max(0, ms));
  const seconds = Math.floor(total / 1000);
  const tenths = Math.floor((total % 1000) / 100);
  return `${seconds}.${tenths}s`;
}

export function RecordDock({ getLatLng, onLocate, onSaved }: Props) {
  const recorder = useRecorder();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const save = async () => {
    if (!recorder.blob) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const form = new FormData();
      form.append("audio", recorder.blob, "ambient.webm");
      const { lat, lng } = getLatLng();
      form.append("lat", String(lat));
      form.append("lng", String(lng));
      form.append("durationMs", String(recorder.elapsedMs));
      const response = await fetch("/api/recordings", {
        method: "POST",
        body: form,
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || "Could not save recording");
      }
      recorder.reset();
      onSaved();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save recording");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pointer-events-auto absolute bottom-4 left-1/2 z-50 w-[min(24rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-xl bg-white p-3 text-sm text-zinc-900 shadow-sm ring-1 ring-zinc-200">
      <p className="mb-2 text-zinc-600">
        Drag the pin to the exact spot, then record.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-md border border-zinc-200 px-3 py-2"
          onClick={onLocate}
        >
          Use my location
        </button>
        {recorder.state !== "recording" ? (
          <button
            type="button"
            className="rounded-md bg-zinc-900 px-3 py-2 text-white"
            onClick={() => void recorder.start()}
          >
            Record
          </button>
        ) : (
          <button
            type="button"
            className="rounded-md bg-red-700 px-3 py-2 text-white"
            onClick={recorder.stop}
          >
            Stop {formatMs(recorder.elapsedMs)}
          </button>
        )}
        {recorder.state === "preview" ? (
          <>
            <button
              type="button"
              className="rounded-md border border-zinc-200 px-3 py-2"
              onClick={recorder.reset}
            >
              Discard
            </button>
            <button
              type="button"
              className="rounded-md bg-zinc-900 px-3 py-2 text-white disabled:opacity-50"
              disabled={saving}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : "Save here"}
            </button>
          </>
        ) : null}
      </div>
      {recorder.previewUrl ? (
        <audio className="mt-2 w-full" controls src={recorder.previewUrl} />
      ) : null}
      {recorder.error || saveError ? (
        <p className="mt-2 text-red-700">{recorder.error || saveError}</p>
      ) : null}
    </div>
  );
}
