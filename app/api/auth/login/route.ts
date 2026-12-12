import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession, isDatabaseConnectionError } from "@/lib/auth";

export async function POST(request: NextRequest) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (typeof body.email !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    console.error("Login database configuration is missing DATABASE_URL");
    return NextResponse.json(
      { error: "Login service is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  let result;
  try {
    result = await db.query(
      "select id,name,email,password_hash,role,constituency,is_active from users where lower(email)=lower($1)",
      [body.email],
    );
  } catch (error) {
    console.error("Login database query failed", error);
    const connectionUnavailable = isDatabaseConnectionError(error);
    return NextResponse.json(
      {
        error: connectionUnavailable
          ? "Cannot connect to the database. Check the Neon connection string and network, then try again."
          : "Unable to sign in right now. Please try again later.",
      },
      { status: connectionUnavailable ? 503 : 500 },
    );
  }

  const user = result.rows[0];
  if (!user?.is_active || !await bcrypt.compare(body.password, user.password_hash)) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }
  await createSession({ id: user.id, name: user.name, email: user.email, role: user.role, constituency: user.constituency });
  return NextResponse.json({ role: user.role, redirect: "/dashboard" });
}
