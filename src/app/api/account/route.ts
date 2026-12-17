import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  clearUserCookie,
  grantUserCookie,
  sessionUserId,
} from "@/lib/owner-auth";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { allowSave, clientIp } from "@/lib/rate-limit";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 200 || !EMAIL.test(email)) {
    return null;
  }
  return email;
}

export async function GET(request: NextRequest) {
  const id = sessionUserId(request);
  if (!id) {
    return NextResponse.json({ email: null });
  }
  const rows = await sql<{ email: string }[]>`
    SELECT email FROM users WHERE id = ${id}::uuid
  `;
  return NextResponse.json({ email: rows[0]?.email ?? null });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    email?: string;
    password?: string;
  } | null;
  const action = body?.action;

  if (action === "logout") {
    const response = NextResponse.json({ email: null });
    clearUserCookie(response);
    return response;
  }

  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || password.length < 8 || password.length > 200) {
    return NextResponse.json(
      { error: "Use an email and a password of at least 8 characters." },
      { status: 400 },
    );
  }

  if (action === "register") {
    const limited = allowSave(`reg:${clientIp(request)}`);
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many accounts from this network. Try again later." },
        { status: 429 },
      );
    }
    const existing = await sql<{ id: string }[]>`
      SELECT id::text FROM users WHERE email = ${email}
    `;
    if (existing[0]) {
      return NextResponse.json({ error: "That email already has an account." }, { status: 409 });
    }
    const rows = await sql<{ id: string; email: string }[]>`
      INSERT INTO users (email, password_hash)
      VALUES (${email}, ${hashPassword(password)})
      RETURNING id::text, email
    `;
    const user = rows[0];
    if (!user) {
      return NextResponse.json({ error: "Could not create account." }, { status: 500 });
    }
    const response = NextResponse.json({ email: user.email });
    grantUserCookie(response, user.id);
    return response;
  }

  if (action === "login") {
    const rows = await sql<{ id: string; email: string; password_hash: string }[]>`
      SELECT id::text, email, password_hash FROM users WHERE email = ${email}
    `;
    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: "Email or password is wrong." }, { status: 401 });
    }
    const response = NextResponse.json({ email: user.email });
    grantUserCookie(response, user.id);
    return response;
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
