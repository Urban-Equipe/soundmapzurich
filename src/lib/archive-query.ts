import { isTag, type Tag } from "@/lib/tags";

export type SortKey = "date" | "time" | "kreis" | "address";
export type GroupKey = "none" | "kreis" | "date" | "time";
export type SortDir = "asc" | "desc";

export function parseSort(value: string | undefined): SortKey {
  if (value === "time" || value === "kreis" || value === "address") {
    return value;
  }
  return "date";
}

export function parseDir(value: string | undefined): SortDir {
  return value === "asc" ? "asc" : "desc";
}

export function parseGroup(value: string | undefined): GroupKey {
  if (value === "kreis" || value === "date" || value === "time") {
    return value;
  }
  return "none";
}

export function parseTag(value: string | undefined): Tag | "" {
  return value && isTag(value) ? value : "";
}
