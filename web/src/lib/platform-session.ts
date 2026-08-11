import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

export const PLATFORM_SESSION_COOKIE = "medivisitco_platform_session";

export function platformAdminKey(): string {
  const key = process.env.PLATFORM_ADMIN_API_KEY ??
    (process.env.NODE_ENV === "production" ? "" : "medivisitco-local-admin-2026");
  if (key.length < 24) {
    throw new Error("PLATFORM_ADMIN_API_KEY must contain at least 24 characters");
  }
  return key;
}

export function sessionToken(key = platformAdminKey()): string {
  return createHash("sha256")
    .update(`medivisitco-platform-session:${key}`)
    .digest("hex");
}

export function secureEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isValidSession(value?: string): boolean {
  return Boolean(value && secureEqual(value, sessionToken()));
}
