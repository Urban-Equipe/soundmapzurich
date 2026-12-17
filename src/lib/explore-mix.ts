import { metresBetween } from "@/lib/grid";

export const EXPLORE_RADIUS_M = 80;
export const EXPLORE_MAX_VOICES = 3;
export const EXPLORE_BED_GAIN = 0.018;
/** Street clips sit around 200 Hz–2 kHz (centroid ~1.7 kHz); keep the bed out of the rumble. */
export const EXPLORE_BED_HP_HZ = 260;
export const EXPLORE_BED_LP_HZ = 2200;
export const EXPLORE_MIN_M = 6;

export type ExploreSource = {
  id: string;
  lat: number;
  lng: number;
  playbackGain: number;
};

export type ExploreVoice = ExploreSource & {
  distanceM: number;
  gain: number;
};

export function mixAtListener(
  listener: { lat: number; lng: number },
  sources: ExploreSource[],
): ExploreVoice[] {
  const ranked = sources
    .map((source) => ({
      ...source,
      distanceM: metresBetween(listener, source),
    }))
    .filter((source) => source.distanceM <= EXPLORE_RADIUS_M)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, EXPLORE_MAX_VOICES);

  const weights = ranked.map((source) => {
    const distance = Math.max(source.distanceM, EXPLORE_MIN_M);
    const edge = Math.max(0, 1 - source.distanceM / EXPLORE_RADIUS_M);
    return (1 / (distance * distance)) * edge * edge;
  });
  const sum = weights.reduce((total, weight) => total + weight, 0);
  if (sum <= 0) {
    return ranked.map((source) => ({ ...source, gain: 0 }));
  }

  return ranked.map((source, index) => {
    const share = weights[index] / sum;
    const equalPower = Math.sqrt(share);
    const gain = equalPower * Math.min(source.playbackGain, 4) * 0.55;
    return { ...source, gain };
  });
}

export function bedGainAtListener(
  listener: { lat: number; lng: number },
  sources: ExploreSource[],
): number {
  let nearest = Infinity;
  for (const source of sources) {
    nearest = Math.min(nearest, metresBetween(listener, source));
  }
  if (!Number.isFinite(nearest) || nearest >= EXPLORE_RADIUS_M) {
    return EXPLORE_BED_GAIN;
  }
  const t = Math.min(1, Math.max(0, (EXPLORE_RADIUS_M - nearest) / EXPLORE_RADIUS_M));
  const smooth = t * t * t * (t * (t * 6 - 15) + 10);
  return EXPLORE_BED_GAIN * (1 - 0.94 * smooth);
}
