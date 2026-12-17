import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const split = stored.indexOf(":");
  if (split < 1) {
    return false;
  }
  const salt = stored.slice(0, split);
  const expected = Buffer.from(stored.slice(split + 1), "hex");
  const got = scryptSync(password, salt, 32);
  return expected.length === got.length && timingSafeEqual(expected, got);
}
