"use client";

import { useEffect, useRef, useState } from "react";
import { useRecorder } from "@/hooks/useRecorder";
import { MAX_DURATION_MS } from "@/lib/audio-limits";

export type AddressPlace = {
  label: string;
  lat: number;
  lng: number;
};

type Props = {
  getLatLng: () => { lat: number; lng: number };
  onLocate: () => Promise<string | null>;
  onPickPlace: (place: AddressPlace) => string | null;
  onSaved: () => void;
  onCollapse?: () => void;
};

function formatMs(ms: number): string {
  const total = Math.min(MAX_DURATION_MS, Math.max(0, ms));
  const seconds = Math.floor(total / 1000);
  const tenths = Math.floor((total % 1000) / 100);
  return `${seconds}.${tenths}s`;
}

export function RecordDock({
  getLatLng,
  onLocate,
  onPickPlace,
  onSaved,
  onCollapse,
}: Props) {
  const recorder = useRecorder();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<AddressPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setPlaces([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounceRef.current = window.setTimeout(() => {
      void fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`)
        .then((response) => response.json())
        .then((body: { places?: AddressPlace[]; error?: string }) => {
          if (body.error) {
            setPlaceError("Address search is unavailable. Try again in a moment.");
            setPlaces([]);
            return;
          }
          setPlaces(body.places ?? []);
        })
        .catch(() => {
          setPlaceError("Address search is unavailable. Try again in a moment.");
        })
        .finally(() => setSearching(false));
    }, 280);
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [query]);

  const save = async () => {
    if (!recorder.blob) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const form = new FormData();
      const mime = recorder.blob.type.split(";")[0] || "audio/webm";
      const ext =
        mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : mime.includes("mpeg") ? "mp3" : "webm";
      form.append("audio", new File([recorder.blob], `ambient.${ext}`, { type: mime }));
      const { lat, lng } = getLatLng();
      form.append("lat", String(lat));
      form.append("lng", String(lng));
      form.append("durationMs", String(recorder.elapsedMs));
      if (recorder.capture) {
        form.append("userAgent", recorder.capture.userAgent);
        if (recorder.capture.micLabel) {
          form.append("micLabel", recorder.capture.micLabel);
        }
        if (recorder.capture.sampleRate) {
          form.append("sampleRate", String(recorder.capture.sampleRate));
        }
      }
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

  const locate = async () => {
    setLocating(true);
    setPlaceError(null);
    const message = await onLocate();
    setPlaceError(message);
    setLocating(false);
  };

  const pick = (place: AddressPlace) => {
    const message = onPickPlace(place);
    setPlaceError(message);
    if (!message) {
      setQuery(place.label);
      setPlaces([]);
    }
  };

  const busy = recorder.state !== "idle";

  return (
    <div className="rounded-xl bg-white p-3 text-sm text-zinc-900 shadow-sm ring-1 ring-zinc-200">
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="text-zinc-600">
          Move the pin, use your location, or enter an address, then record.
        </p>
        {onCollapse && !busy ? (
          <button
            type="button"
            className="rounded-md px-2 py-1 text-zinc-500"
            onClick={onCollapse}
          >
            Close
          </button>
        ) : null}
      </div>
      <div className="relative mb-2">
        <label className="sr-only" htmlFor="address-search">
          Address
        </label>
        <input
          id="address-search"
          className="w-full rounded-md border border-zinc-200 px-3 py-2"
          placeholder="Langstrasse 10, Zürich"
          value={query}
          autoComplete="off"
          onChange={(event) => {
            setQuery(event.target.value);
            setPlaceError(null);
          }}
        />
        {places.length > 0 ? (
          <ul className="absolute bottom-full z-10 mb-1 max-h-48 w-full overflow-auto rounded-md bg-white ring-1 ring-zinc-200">
            {places.map((place) => (
              <li key={`${place.label}-${place.lat}`}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left hover:bg-zinc-50"
                  onClick={() => pick(place)}
                >
                  {place.label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {searching ? (
          <p className="mt-1 text-xs text-zinc-500">Searching addresses…</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-md border border-zinc-200 px-3 py-2 disabled:opacity-50"
          disabled={locating}
          onClick={() => void locate()}
        >
          {locating ? "Locating…" : "Use my location"}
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
      {recorder.error || saveError || placeError ? (
        <p className="mt-2 text-red-700">{recorder.error || saveError || placeError}</p>
      ) : null}
    </div>
  );
}
