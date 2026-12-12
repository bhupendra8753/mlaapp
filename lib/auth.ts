import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { jwtVerify, SignJWT } from "jose";
import { db } from "./db";

export type Role = "ADMIN" | "MP" | "MLA" | "USER";
export type SessionUser = { id: number; name: string; email: string; role: Role; constituency?: string };

export function isDatabaseConnectionError(error: unknown) {
  const code = error instanceof Error && "code" in error ? error.code : undefined;
  return (
    typeof code === "string" &&
    (code.startsWith("08") ||
      ["ENOTFOUND", "EAI_AGAIN", "EAI_FAIL", "EAI_NONAME", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH"].includes(code))
  );
}

export async function getApiSession() {
  try {
    return { ok: true as const, session: await getSession() };
  } catch (error) {
    if (!isDatabaseConnectionError(error)) throw error;
    console.error("Session database verification failed", error);
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Database temporarily unavailable. Please try again." },
        { status: 503 },
      ),
    };
  }
}

const secret = new TextEncoder().encode(process.env.AUTH_SECRET || "development-only-secret-change-before-production");

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ user }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("8h").sign(secret);
  const cookieStore = await cookies();
  cookieStore.set("session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 28800 });
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("session")?.value;
  if (!token) return null;
  let user: SessionUser | undefined;
  try {
    const { payload } = await jwtVerify(token, secret);
    user = payload.user as SessionUser | undefined;
  } catch {
    return null;
  }
  if (!user || !Number.isInteger(user.id)) return null;
  const result = await db.query(
    "select id,name,email,role,constituency from users where id=$1 and is_active=true",
    [user.id],
  );
  const activeUser = result.rows[0];
  if (!activeUser || activeUser.role !== user.role) return null;
  return {
    id: activeUser.id,
    name: activeUser.name,
    email: activeUser.email,
    role: activeUser.role,
    constituency: activeUser.constituency ?? undefined,
  };
}

export async function requireSession(roles?: Role[]) {
  const user = await getSession();
  if (!user) throw new Error("UNAUTHORIZED");
  if (roles && !roles.includes(user.role)) throw new Error("FORBIDDEN");
  return user;
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete("session");
}

export function asForbidden(error: unknown) {
  return error instanceof Error && error.message === "FORBIDDEN";
}

