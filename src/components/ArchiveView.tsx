"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccountBar } from "@/components/AccountBar";
import {
  parseDir,
  parseGroup,
  parseSort,
  parseTag,
  type GroupKey,
  type SortDir,
  type SortKey,
} from "@/lib/archive-query";
import { applyPlaybackGain, resumePlayback } from "@/lib/playback-gain";
import { TAG_LABELS, TAG_VOCAB, type Tag } from "@/lib/tags";

export type ArchiveClip = {
  id: string;
  kreis: string;
  knr: number;
  address: string | null;
  durationMs: number | null;
  createdAt: string;
  tags: Tag[];
  playbackGain: number;
  device: string | null;
  canEdit?: boolean;
  mine?: boolean;
};

type Props = {
  from: string;
  to: string;
  sort: SortKey;
  dir: SortDir;
  group: GroupKey;
  tag: Tag | "";
};

function zurichParts(iso: string) {
  const parts = new Intl.DateTimeFormat("de-CH", {
    timeZone: "Europe/Zurich",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const hour = get("hour");
  const minute = get("minute");
  return {
    date: `${get("day")}.${get("month")}.${get("year")}`,
    time: `${hour}:${minute}`,
    minutes: Number(hour) * 60 + Number(minute),
  };
}

function compareClips(a: ArchiveClip, b: ArchiveClip, sort: SortKey, dir: SortDir) {
  const aParts = zurichParts(a.createdAt);
  const bParts = zurichParts(b.createdAt);
  let result = 0;
  if (sort === "date") {
    result = a.createdAt.localeCompare(b.createdAt);
  } else if (sort === "time") {
    result = aParts.minutes - bParts.minutes;
  } else if (sort === "kreis") {
    result = a.knr - b.knr || a.kreis.localeCompare(b.kreis, "de-CH");
  } else {
    result = (a.address ?? "").localeCompare(b.address ?? "", "de-CH");
  }
  return dir === "asc" ? result : -result;
}

function groupLabel(clip: ArchiveClip, group: GroupKey): string {
  const parts = zurichParts(clip.createdAt);
  if (group === "kreis") {
    return clip.kreis;
  }
  if (group === "date") {
    return parts.date;
  }
  if (group === "time") {
    return parts.time;
  }
  return "";
}

function groupSortKey(clip: ArchiveClip, group: GroupKey): string | number {
  if (group === "kreis") {
    return clip.knr;
  }
  if (group === "date") {
    return clip.createdAt.slice(0, 10);
  }
  if (group === "time") {
    return zurichParts(clip.createdAt).minutes;
  }
  return 0;
}

export function ArchiveView({ from, to, sort, dir, group, tag }: Props) {
  const router = useRouter();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [clips, setClips] = useState<ArchiveClip[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [mineOnly, setMineOnly] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams();
    if (from) {
      params.set("from", from);
    }
    if (to) {
      params.set("to", to);
    }
    const query = params.toString();
    void fetch(`/api/recordings${query ? `?${query}` : ""}`)
      .then((response) => response.json())
      .then((body: { recordings?: ArchiveClip[]; error?: string }) => {
        if (body.error) {
          setError("Could not load recordings.");
          setClips([]);
          return;
        }
        setError(null);
        setClips(body.recordings ?? []);
      })
      .catch(() => {
        setError("Could not load recordings.");
        setClips([]);
      });
  }, [from, to, reload]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !playingId) {
      return;
    }
    audio.src = `/api/recordings/${playingId}/audio`;
    applyPlaybackGain(
      audio,
      clips?.find((clip) => clip.id === playingId)?.playbackGain ?? 1,
    );
    resumePlayback(audio);
    const play = audio.play();
    if (play) {
      void play.catch(() => {
        setPlayingId(null);
      });
    }
    const onEnded = () => setPlayingId(null);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause();
      audio.removeEventListener("ended", onEnded);
    };
  }, [playingId, clips]);

  const sections = useMemo(() => {
    if (!clips) {
      return [];
    }
    const ordered = clips
      .filter((clip) => (!tag || clip.tags.includes(tag)) && (!mineOnly || clip.mine))
      .sort((a, b) => compareClips(a, b, sort, dir));
    if (group === "none") {
      return [{ key: "all", label: null as string | null, items: ordered }];
    }
    const buckets = new Map<string, ArchiveClip[]>();
    const meta = new Map<string, string | number>();
    for (const clip of ordered) {
      const label = groupLabel(clip, group);
      if (!buckets.has(label)) {
        buckets.set(label, []);
        meta.set(label, groupSortKey(clip, group));
      }
      buckets.get(label)?.push(clip);
    }
    const labels = [...buckets.keys()].sort((a, b) => {
      const av = meta.get(a);
      const bv = meta.get(b);
      if (typeof av === "number" && typeof bv === "number") {
        return av - bv;
      }
      return String(av).localeCompare(String(bv), "de-CH");
    });
    if (dir === "desc" && (group === "date" || group === "time")) {
      labels.reverse();
    }
    return labels.map((label) => ({
      key: label,
      label,
      items: buckets.get(label) ?? [],
    }));
  }, [clips, sort, dir, group, tag, mineOnly]);

  const pushQuery = (next: {
    from?: string;
    to?: string;
    sort?: SortKey;
    dir?: SortDir;
    group?: GroupKey;
    tag?: Tag | "";
  }) => {
    const params = new URLSearchParams();
    const nextFrom = next.from ?? from;
    const nextTo = next.to ?? to;
    const nextSort = next.sort ?? sort;
    const nextDir = next.dir ?? dir;
    const nextGroup = next.group ?? group;
    const nextTag = next.tag ?? tag;
    if (nextFrom) {
      params.set("from", nextFrom);
    }
    if (nextTo) {
      params.set("to", nextTo);
    }
    if (nextSort !== "date") {
      params.set("sort", nextSort);
    }
    if (nextDir !== "desc") {
      params.set("dir", nextDir);
    }
    if (nextGroup !== "none") {
      params.set("group", nextGroup);
    }
    if (nextTag) {
      params.set("tag", nextTag);
    }
    const query = params.toString();
    router.replace(query ? `/archive?${query}` : "/archive");
  };

  const toggle = (id: string) => {
    const audio = audioRef.current;
    if (playingId === id && audio && !audio.paused) {
      audio.pause();
      setPlayingId(null);
      return;
    }
    setPlayingId(id);
  };

  return (
    <div className="archive">
      <audio ref={audioRef} preload="metadata" />
      <AccountBar onAuth={() => setReload((value) => value + 1)} />
      <form
        className="archive__filters"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="archive__field">
          From
          <input
            type="date"
            value={from}
            onChange={(event) => pushQuery({ from: event.target.value })}
          />
        </label>
        <label className="archive__field">
          To
          <input
            type="date"
            value={to}
            onChange={(event) => pushQuery({ to: event.target.value })}
          />
        </label>
        <label className="archive__field">
          Sort
          <select
            value={sort}
            onChange={(event) =>
              pushQuery({ sort: parseSort(event.target.value) })
            }
          >
            <option value="date">Date</option>
            <option value="time">Time</option>
            <option value="kreis">Stadtkreis</option>
            <option value="address">Address</option>
          </select>
        </label>
        <label className="archive__field">
          Order
          <select
            value={dir}
            onChange={(event) =>
              pushQuery({ dir: parseDir(event.target.value) })
            }
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </label>
        <label className="archive__field">
          Group
          <select
            value={group}
            onChange={(event) =>
              pushQuery({ group: parseGroup(event.target.value) })
            }
          >
            <option value="none">None</option>
            <option value="kreis">Stadtkreis</option>
            <option value="date">Date</option>
            <option value="time">Time</option>
          </select>
        </label>
        <label className="archive__field">
          Tag
          <select
            value={tag}
            onChange={(event) => pushQuery({ tag: parseTag(event.target.value) })}
          >
            <option value="">All</option>
            {TAG_VOCAB.map((item) => (
              <option key={item} value={item}>
                {TAG_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="archive__field archive__field--mine">
          Mine
          <input
            type="checkbox"
            checked={mineOnly}
            onChange={(event) => setMineOnly(event.target.checked)}
          />
        </label>
      </form>

      {error ? <p className="archive__error">{error}</p> : null}

      {clips &&
      sections.reduce((count, section) => count + section.items.length, 0) === 0 &&
      !error ? (
        <p className="archive__empty">
          No recordings yet.{" "}
          <Link href="/">Record from the map.</Link>
        </p>
      ) : null}

      {sections.map((section) => (
        <section key={section.key} className="archive__section">
          {section.label ? (
            <h2 className="archive__group">{section.label}</h2>
          ) : null}
          <ul className="archive__list">
            {section.items.map((clip) => {
              const parts = zurichParts(clip.createdAt);
              return (
                <li key={clip.id} className="archive__item">
                  <button
                    type="button"
                    className={`archive__row ${
                      playingId === clip.id ? "archive__row--active" : ""
                    }`}
                    onClick={() => toggle(clip.id)}
                  >
                    <span>{playingId === clip.id ? "Pause" : "Play"}</span>
                    <span className="archive__meta">
                      <span>
                        {parts.date} {parts.time}
                      </span>
                      {clip.address ? (
                        <span className="archive__address">{clip.address}</span>
                      ) : null}
                      {group !== "kreis" ? (
                        <span className="archive__address">{clip.kreis}</span>
                      ) : null}
                      {clip.device ? (
                        <span className="archive__tags">{clip.device}</span>
                      ) : null}
                      {clip.tags.length > 0 ? (
                        <span className="archive__tags">
                          {clip.tags.map((item) => TAG_LABELS[item]).join(" · ")}
                        </span>
                      ) : null}
                    </span>
                  </button>
                  {clip.canEdit ? (
                    <a
                      className="archive__delete"
                      href={`/api/recordings/${clip.id}/audio?download=1`}
                    >
                      Download
                    </a>
                  ) : null}
                  {clip.canEdit ? (
                    <button
                      type="button"
                      className="archive__delete"
                      onClick={() => {
                        if (!window.confirm("Delete this recording?")) {
                          return;
                        }
                        void fetch(`/api/recordings/${clip.id}`, {
                          method: "DELETE",
                        }).then((response) => {
                          if (!response.ok) {
                            setError("Could not delete this recording.");
                            return;
                          }
                          setClips(
                            (list) =>
                              list?.filter((item) => item.id !== clip.id) ?? [],
                          );
                        });
                      }}
                    >
                      Delete
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
