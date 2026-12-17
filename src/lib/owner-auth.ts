import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import type { NextRequest, NextResponse } from "next/server";

const EDITS_COOKIE = "sono-edits";
const ADMIN_COOKIE = "sono-admin";
const USER_COOKIE = "sono-user";
const MAX_OWNED = 80;

function secret(): string {
  return process.env.SONO_SECRET ?? process.env.SONO_ADMIN_PASSWORD ?? "";
}

function adminPassword(): string {
  return process.env.SONO_ADMIN_PASSWORD ?? "";
}

function sign(value: string): string {
  const key = secret();
  if (!key) {
    return "";
  }
  return createHmac("sha256", key).update(value).digest("base64url");
}

function verify(value: string, mac: string): boolean {
  const expected = sign(value);
  if (!expected || !mac) {
    return false;
  }
  const a = Buffer.from(expected);
  const b = Buffer.from(mac);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function hashToken(token: string): string {
  return createHmac("sha256", "sono-edit-token").update(token).digest("hex");
}

export function newEditToken(): string {
  return randomBytes(24).toString("base64url");
}

type EditsPayload = { t: Record<string, string> };

function readEdits(request: NextRequest): EditsPayload {
  const raw = request.cookies.get(EDITS_COOKIE)?.value;
  if (!raw) {
    return { t: {} };
  }
  const split = raw.lastIndexOf(".");
  if (split < 1) {
    return { t: {} };
  }
  const body = raw.slice(0, split);
  const mac = raw.slice(split + 1);
  if (!verify(body, mac)) {
    return { t: {} };
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString()) as EditsPayload;
    return parsed?.t ? parsed : { t: {} };
  } catch {
    return { t: {} };
  }
}

function writeEditsCookie(response: NextResponse, payload: EditsPayload) {
  const ids = Object.keys(payload.t);
  if (ids.length > MAX_OWNED) {
    for (const id of ids.slice(0, ids.length - MAX_OWNED)) {
      delete payload.t[id];
    }
  }
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = sign(body);
  if (!mac) {
    return;
  }
  response.cookies.set(EDITS_COOKIE, `${body}.${mac}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
    secure: process.env.NODE_ENV === "production",
  });
}

export function grantEditCookie(
  request: NextRequest,
  response: NextResponse,
  id: string,
  token: string,
) {
  const payload = readEdits(request);
  payload.t[id] = token;
  writeEditsCookie(response, payload);
}

function isLocalDev(request: NextRequest): boolean {
  const host = request.nextUrl.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

export function isAdmin(request: NextRequest): boolean {
  if (isLocalDev(request)) {
    return true;
  }
  const raw = request.cookies.get(ADMIN_COOKIE)?.value;
  if (!raw || !adminPassword()) {
    return false;
  }
  return verify("admin", raw);
}

export function grantAdminCookie(response: NextResponse) {
  const mac = sign("admin");
  if (!mac) {
    return;
  }
  response.cookies.set(ADMIN_COOKIE, mac, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  });
}

export function checkAdminPassword(password: string): boolean {
  const expected = adminPassword();
  if (!expected || !password) {
    return false;
  }
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export function sessionUserId(request: NextRequest): string | null {
  const raw = request.cookies.get(USER_COOKIE)?.value;
  if (!raw) {
    return null;
  }
  const split = raw.lastIndexOf(".");
  if (split < 1) {
    return null;
  }
  const id = raw.slice(0, split);
  const mac = raw.slice(split + 1);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !verify(id, mac)) {
    return null;
  }
  return id;
}

export function grantUserCookie(response: NextResponse, userId: string) {
  const mac = sign(userId);
  if (!mac) {
    return;
  }
  response.cookies.set(USER_COOKIE, `${userId}.${mac}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearUserCookie(response: NextResponse) {
  response.cookies.set(USER_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function canMutate(
  request: NextRequest,
  id: string,
  editTokenHash: string | null,
  ownerUserId: string | null = null,
): boolean {
  if (isAdmin(request)) {
    return true;
  }
  const signedIn = sessionUserId(request);
  if (signedIn && ownerUserId && signedIn === ownerUserId) {
    return true;
  }
  if (!editTokenHash) {
    return false;
  }
  const token = readEdits(request).t[id];
  if (!token) {
    return false;
  }
  const got = hashToken(token);
  const a = Buffer.from(got);
  const b = Buffer.from(editTokenHash);
  return a.length === b.length && timingSafeEqual(a, b);
}
