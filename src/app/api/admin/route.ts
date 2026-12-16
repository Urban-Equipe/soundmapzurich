import { NextRequest, NextResponse } from "next/server";
import {
  checkAdminPassword,
  grantAdminCookie,
  isAdmin,
} from "@/lib/owner-auth";

export async function GET(request: NextRequest) {
  return NextResponse.json({ admin: isAdmin(request) });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | { password?: string }
    | null;
  if (!checkAdminPassword(body?.password ?? "")) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }
  const response = NextResponse.json({ admin: true });
  grantAdminCookie(response);
  return response;
}
