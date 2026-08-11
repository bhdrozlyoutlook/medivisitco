import { NextRequest, NextResponse } from "next/server";
import {
  isValidSession,
  PLATFORM_SESSION_COOKIE,
  platformAdminKey,
  secureEqual,
  sessionToken,
} from "@/lib/platform-session";

export async function GET(request: NextRequest) {
  return NextResponse.json({
    authenticated: isValidSession(
      request.cookies.get(PLATFORM_SESSION_COOKIE)?.value,
    ),
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { key?: unknown } | null;
  if (typeof body?.key !== "string" || !secureEqual(body.key, platformAdminKey())) {
    return NextResponse.json({ message: "Yönetici anahtarı geçersiz." }, { status: 401 });
  }

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(PLATFORM_SESSION_COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(PLATFORM_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
