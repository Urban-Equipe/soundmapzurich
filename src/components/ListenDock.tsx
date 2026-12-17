"use client";

import { useEffect, useRef, useState } from "react";
import { TagEditor } from "@/components/TagEditor";
import { applyPlaybackGain, resumePlayback } from "@/lib/playback-gain";
import type { Tag } from "@/lib/tags";

export type MapClip = {
  id: string;
  durationMs: number | null;
  createdAt: string;
  tags: Tag[];
  tagsStatus: string;
  playbackGain: number;
  device: string | null;
  canEdit?: boolean;
  mine?: boolean;
};

type Props = {
  clips: MapClip[];
  onClose: () => void;
  onDeleted?: (id: string) => void;
};

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const safe = Math.floor(seconds);
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("de-CH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function recordingsTitle(count: number): string {
  return count === 1 ? "1 recording" : `${count} recordings`;
}

export function ListenDock({ clips, onClose, onDeleted }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [editedTags, setEditedTags] = useState<Record<string, Tag[]>>({});
  const [deleting, setDeleting] = useState(false);

  const clip = clips[index];
  const clipId = clip?.id;
  const playbackGain = clip?.playbackGain ?? 1;

  useEffect(() => {
    setIndex(0);
  }, [clips]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !clipId) {
      return;
    }
    setError(null);
    setCurrent(0);
    setDuration(0);
    setPlaying(false);
    audio.src = `/api/recordings/${clipId}/audio`;

    const onPlay = () => {
      setError(null);
      setPlaying(true);
    };
    const onPause = () => setPlaying(false);
    const onTime = () => setCurrent(audio.currentTime);
    const onMeta = () => {
      const next = audio.duration;
      setDuration(Number.isFinite(next) && next > 0 ? next : 0);
    };
    const onFail = () => {
      setError("Could not play this recording.");
      setPlaying(false);
    };
    const onEnded = () => {
      if (index < clips.length - 1) {
        setIndex((value) => value + 1);
      } else {
        setPlaying(false);
      }
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("error", onFail);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("error", onFail);
      audio.removeEventListener("ended", onEnded);
    };
  }, [clipId, clips.length, index]);

  if (!clip) {
    return null;
  }

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    if (audio.paused) {
      applyPlaybackGain(audio, playbackGain);
      resumePlayback(audio);
      void audio.play().catch(() => {
        setError("Could not play this recording.");
        setPlaying(false);
      });
    } else {
      audio.pause();
    }
  };

  const length =
    Number.isFinite(duration) && duration > 0
      ? duration
      : clip.durationMs && clip.durationMs > 0
        ? clip.durationMs / 1000
        : 0;

  return (
    <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-zinc-200">
      <audio ref={audioRef} preload="metadata" />
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="text-zinc-600">{recordingsTitle(clips.length)}</p>
        <button
          type="button"
          className="rounded-md px-2 py-1 text-zinc-500"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      <p className="mb-2 text-xs text-zinc-500">
        {formatWhen(clip.createdAt)}
        {clip.device ? <span className="block text-zinc-400">{clip.device}</span> : null}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-md bg-zinc-900 px-3 py-2 text-white"
          onClick={toggle}
        >
          {playing ? "Pause" : "Play"}
        </button>
        {clips.length > 1 ? (
          <button
            type="button"
            className="rounded-md border border-zinc-200 px-3 py-2 disabled:opacity-40"
            disabled={index >= clips.length - 1}
            onClick={() => setIndex((value) => Math.min(clips.length - 1, value + 1))}
          >
            Next
          </button>
        ) : null}
        {clip.canEdit ? (
          <a
            className="rounded-md border border-zinc-200 px-3 py-2"
            href={`/api/recordings/${clip.id}/audio?download=1`}
          >
            Download
          </a>
        ) : null}
        {clip.canEdit ? (
          <button
            type="button"
            className="rounded-md border border-red-200 px-3 py-2 text-red-700 disabled:opacity-50"
            disabled={deleting}
            onClick={() => {
              if (!window.confirm("Delete this recording?")) {
                return;
              }
              setDeleting(true);
              void fetch(`/api/recordings/${clip.id}`, { method: "DELETE" })
                .then((response) => {
                  if (!response.ok) {
                    throw new Error();
                  }
                  onDeleted?.(clip.id);
                })
                .catch(() => setError("Could not delete this recording."))
                .finally(() => setDeleting(false));
            }}
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        ) : null}
        <span className="ml-auto text-xs text-zinc-500">
          {formatClock(current)} / {formatClock(length)}
        </span>
      </div>
      <TagEditor
        recordingId={clip.id}
        tags={editedTags[clip.id] ?? clip.tags}
        status={clip.tagsStatus}
        canEdit={Boolean(clip.canEdit)}
        onChange={(tags) => setEditedTags((value) => ({ ...value, [clip.id]: tags }))}
      />
      {clips.length > 1 ? (
        <ul className="mt-2 max-h-40 overflow-auto text-xs">
          {clips.map((item, clipIndex) => (
            <li key={item.id} className="border-t border-zinc-100">
              <button
                type="button"
                className={`flex w-full justify-between px-1 py-2 text-left ${
                  clipIndex === index ? "font-medium text-zinc-900" : "text-zinc-500"
                }`}
                onClick={() => setIndex(clipIndex)}
              >
                <span>{formatWhen(item.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="mt-2 text-red-700">{error}</p> : null}
    </div>
  );
}
