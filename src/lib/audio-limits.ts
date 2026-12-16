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

export function mimeFromUpload(file: File): string | null {
  const fromType = baseMime(file.type);
  if (fromType && ALLOWED_MIME.has(fromType)) {
    return fromType;
  }
  const name = file.name.toLowerCase();
  if (name.endsWith(".webm")) {
    return "audio/webm";
  }
  if (name.endsWith(".ogg") || name.endsWith(".oga")) {
    return "audio/ogg";
  }
  if (name.endsWith(".m4a") || name.endsWith(".mp4")) {
    return "audio/mp4";
  }
  if (name.endsWith(".mp3")) {
    return "audio/mpeg";
  }
  if (name.endsWith(".wav")) {
    return "audio/wav";
  }
  return null;
}
