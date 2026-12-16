const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Walks the city: a handful per hour, not a dump. */
export const SAVE_LIMIT_HOUR = 8;
export const SAVE_LIMIT_DAY = 24;

type Hit = { at: number };

const hits = new Map<string, Hit[]>();

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function allowSave(ip: string): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((hit) => now - hit.at < DAY_MS);
  const hourCount = list.filter((hit) => now - hit.at < HOUR_MS).length;
  if (hourCount >= SAVE_LIMIT_HOUR) {
    const oldestHour = list.find((hit) => now - hit.at < HOUR_MS);
    const retryAfterSec = oldestHour
      ? Math.ceil((HOUR_MS - (now - oldestHour.at)) / 1000)
      : 3600;
    hits.set(ip, list);
    return { ok: false, retryAfterSec };
  }
  if (list.length >= SAVE_LIMIT_DAY) {
    const oldest = list[0];
    const retryAfterSec = oldest
      ? Math.ceil((DAY_MS - (now - oldest.at)) / 1000)
      : 86400;
    hits.set(ip, list);
    return { ok: false, retryAfterSec };
  }
  list.push({ at: now });
  hits.set(ip, list);
  return { ok: true };
}
