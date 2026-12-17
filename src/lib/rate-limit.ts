const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Walks the city: a handful per hour, not a dump. Signed-in is a year-long walk. */
export const SAVE_LIMIT_HOUR = 8;
export const SAVE_LIMIT_DAY = 24;
export const SAVE_LIMIT_HOUR_USER = 40;
export const SAVE_LIMIT_DAY_USER = 200;

type Hit = { at: number };

const hits = new Map<string, Hit[]>();

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function allowSave(
  ip: string,
  signedIn = false,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const hourCap = signedIn ? SAVE_LIMIT_HOUR_USER : SAVE_LIMIT_HOUR;
  const dayCap = signedIn ? SAVE_LIMIT_DAY_USER : SAVE_LIMIT_DAY;
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((hit) => now - hit.at < DAY_MS);
  const hourCount = list.filter((hit) => now - hit.at < HOUR_MS).length;
  if (hourCount >= hourCap) {
    const oldestHour = list.find((hit) => now - hit.at < HOUR_MS);
    const retryAfterSec = oldestHour
      ? Math.ceil((HOUR_MS - (now - oldestHour.at)) / 1000)
      : 3600;
    hits.set(ip, list);
    return { ok: false, retryAfterSec };
  }
  if (list.length >= dayCap) {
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
