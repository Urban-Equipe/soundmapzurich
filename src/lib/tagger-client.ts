import { writeFile } from "fs/promises";
import path from "path";
import { AUDIO_ROOT } from "@/lib/audio-store";

const TAGGER_URL = process.env.TAGGER_URL ?? "http://localhost:8090";
const TIMEOUT_MS = 120_000;

/** AAC copy for iPhone playback. Tags are set by hand, not by the model. */
export async function writePlaybackCopy(id: string, filename: string): Promise<void> {
  try {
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
  } catch (error) {
    console.error(`playback copy failed for ${id}`, error);
  }
}
