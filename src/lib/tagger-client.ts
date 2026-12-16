import { sql } from "@/lib/db";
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
