export const TAG_VOCAB = [
  "traffic",
  "train/tram",
  "people",
  "kids",
  "natural",
  "mechanical",
] as const;

export type Tag = (typeof TAG_VOCAB)[number];

export const TAG_LABELS: Record<Tag, string> = {
  traffic: "Traffic",
  "train/tram": "Train / tram",
  people: "People",
  kids: "Kids",
  natural: "Natural",
  mechanical: "Mechanical",
};

export function isTag(value: string): value is Tag {
  return (TAG_VOCAB as readonly string[]).includes(value);
}

export function displayTags(suggested: string[], chosen: string[] | null): Tag[] {
  const source = chosen ?? suggested;
  return source.filter(isTag);
}
