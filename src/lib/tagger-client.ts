import { writeFile } from "fs/promises";
import path from "path";
import { sql } from "@/lib/db";
import { AUDIO_ROOT } from "@/lib/audio-store";
import { isTag } from "@/lib/tags";

const TAGGER_URL = process.env.TAGGER_URL ?? "http://localhost:8090";
const TIMEOUT_MS = 120_000;

type AnalyzeResult = {
  tags: string[];
  lufs: number | null;
  playbackGain: number;
};

export async function analyzeRecording(id: string, filename: string): Promise<void> {
  try {
    const response = await fetch(`${TAGGER_URL}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`tagger responded ${response.status} ${detail}`.trim());
    }
    const result = (await response.json()) as AnalyzeResult;
    const tags = result.tags.filter(isTag);
    await writePlaybackCopy(id, filename).catch((error) => {
      console.error(`playback copy failed for ${id}`, error);
    });
    await sql`
      UPDATE recordings
      SET tags_status = 'ready',
          tags_suggested = ${tags},
          lufs = ${result.lufs},
          playback_gain = ${result.playbackGain}
      WHERE id = ${id}::uuid
    `;
  } catch (error) {
    console.error(`tagger failed for ${id}`, error);
    await sql`
      UPDATE recordings SET tags_status = 'failed' WHERE id = ${id}::uuid
    `.catch(() => undefined);
  }
}

async function writePlaybackCopy(id: string, filename: string): Promise<void> {
  const response = await fetch(`${TAGGER_URL}/playback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`tagger playback ${response.status}`);
  }
  const body = Buffer.from(await response.arrayBuffer());
  if (body.byteLength < 64) {
    throw new Error("tagger playback empty");
  }
  await writeFile(path.join(/* turbopackIgnore: true */ AUDIO_ROOT, `${id}.m4a`), body);
}
