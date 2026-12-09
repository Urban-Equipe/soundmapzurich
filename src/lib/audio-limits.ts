export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_DURATION_MS = 30_000;

export const ALLOWED_MIME = new Set([
  "audio/webm",
  "audio/webm;codecs=opus",
  "audio/ogg",
  "audio/ogg;codecs=opus",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
]);

export function extensionForMime(mime: string): string {
  if (mime.includes("webm")) {
    return "webm";
  }
  if (mime.includes("ogg")) {
    return "ogg";
  }
  if (mime.includes("mp4")) {
    return "m4a";
  }
  if (mime.includes("mpeg")) {
    return "mp3";
  }
  return "wav";
}

export function baseMime(mime: string): string {
  return mime.split(";")[0]?.trim().toLowerCase() ?? "";
}
