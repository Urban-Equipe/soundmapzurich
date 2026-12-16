export const TAG_VOCAB = [
  "traffic",
  "train/tram",
  "aircraft",
  "boats",
  "humans",
  "animals",
  "wind",
  "rain",
  "water",
  "vegetation",
  "bells",
  "construction",
  "emergency",
  "music",
  "mechanical",
] as const;

export type Tag = (typeof TAG_VOCAB)[number];

export const TAG_LABELS: Record<Tag, string> = {
  traffic: "Traffic",
  "train/tram": "Train / tram",
  aircraft: "Aircraft",
  boats: "Boats",
  humans: "Humans",
  animals: "Animals",
  wind: "Wind",
  rain: "Rain",
  water: "Water",
  vegetation: "Vegetation",
  bells: "Bells",
  construction: "Construction",
  emergency: "Emergency",
  music: "Music",
  mechanical: "Mechanical",
};

export function isTag(value: string): value is Tag {
  return (TAG_VOCAB as readonly string[]).includes(value);
}

export function displayTags(suggested: string[], chosen: string[] | null): Tag[] {
  const source = chosen ?? suggested;
  return source.filter(isTag);
}
