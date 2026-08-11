import { NextRequest, NextResponse } from "next/server";
import {
  isValidSession,
  PLATFORM_SESSION_COOKIE,
  platformAdminKey,
} from "@/lib/platform-session";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: RouteContext) {
  if (!isValidSession(request.cookies.get(PLATFORM_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ message: "Yönetici oturumu gerekli." }, { status: 401 });
  }

  const { path } = await context.params;
  if (!path.length || path.some((part) => !/^[a-z0-9-]+$/i.test(part))) {
    return NextResponse.json({ message: "Geçersiz yönetim yolu." }, { status: 400 });
  }
  const baseUrl = process.env.API_BASE_URL ?? "http://localhost:3000";
  const target = new URL(`/v1/platform/${path.join("/")}`, baseUrl);
  target.search = request.nextUrl.search;

  const body = request.method === "GET" ? undefined : await request.text();
  const upstream = await fetch(target, {
    method: request.method,
    headers: {
      "x-platform-admin-key": platformAdminKey(),
      ...(body ? { "content-type": request.headers.get("content-type") ?? "application/json" } : {}),
    },
    body,
    cache: "no-store",
  }).catch(() => null);

  if (!upstream) {
    return NextResponse.json(
      { message: "Backend API erişilebilir değil. API'nin 3000 portunda çalıştığını kontrol edin." },
      { status: 502 },
    );
  }
  return new NextResponse(await upstream.text(), {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
  });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
