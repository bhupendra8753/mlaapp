import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { getApiSession, type Role } from "@/lib/auth";
import { db } from "@/lib/db";

const roles: Role[] = ["ADMIN", "MP", "MLA", "USER"];
const isRole = (value: unknown): value is Role =>
  roles.some((role) => role === value);

export async function POST(request: NextRequest) {
  const auth = await getApiSession();
  if (!auth.ok) return auth.response;
  const session = auth.session;
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const constituency = typeof body.constituency === "string" ? body.constituency.trim() : "";
  const designation = typeof body.designation === "string" ? body.designation.trim() : "";
  if (
    name.length < 2 ||
    name.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    password.length < 8 ||
    password.length > 128 ||
    !isRole(body.role) ||
    ((body.role === "MP" || body.role === "MLA") && (!constituency || constituency.length > 180)) ||
    designation.length > 120
  ) {
    return NextResponse.json(
      { error: "Enter a valid name, email, password (at least 8 characters), role, and constituency for representatives" },
      { status: 400 },
    );
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await db.query(
      `insert into users(name,email,password_hash,role,constituency,designation)
       values($1,$2,$3,$4,$5,$6)
       returning id,name,email,role,constituency,designation,is_active,created_at`,
      [name, email, passwordHash, body.role, constituency || null, designation || null],
    );
    return NextResponse.json({ user: result.rows[0] }, { status: 201 });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : undefined;
    if (code === "23505") {
      return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
    }
    console.error("Admin user creation failed", error);
    return NextResponse.json({ error: "Unable to create user right now" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await getApiSession();
  if (!auth.ok) return auth.response;
  const session = auth.session;
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id < 1 || typeof body.isActive !== "boolean" || !isRole(body.role)) {
    return NextResponse.json({ error: "Provide a valid user, role, and active state" }, { status: 400 });
  }
  if (id === session.id && (body.role !== "ADMIN" || !body.isActive)) {
    return NextResponse.json({ error: "You cannot change your own admin role or deactivate your account" }, { status: 400 });
  }

  const constituency = typeof body.constituency === "string" ? body.constituency.trim() : "";
  if (constituency.length > 180) {
    return NextResponse.json({ error: "Constituency must be 180 characters or fewer" }, { status: 400 });
  }

  try {
    const currentResult = await db.query("select id,role,is_active,constituency from users where id=$1", [id]);
    const current = currentResult.rows[0];
    if (!current) return NextResponse.json({ error: "User not found" }, { status: 404 });

    if ((body.role === "MP" || body.role === "MLA") && !constituency && !current.constituency) {
      return NextResponse.json({ error: "A constituency is required for MP and MLA accounts" }, { status: 400 });
    }
    if (current.role === "ADMIN" && current.is_active && (body.role !== "ADMIN" || !body.isActive)) {
      const admins = await db.query(
        "select count(*)::int as count from users where role='ADMIN' and is_active=true and id<>$1",
        [id],
      );
      if (admins.rows[0].count === 0) {
        return NextResponse.json({ error: "At least one active admin account must remain" }, { status: 409 });
      }
    }

    const result = await db.query(
      `update users set role=$2,is_active=$3,
         constituency=case when $2 in ('MP','MLA') then coalesce(nullif($4,''),constituency) else null end
       where id=$1
       returning id,name,email,role,constituency,designation,is_active,created_at`,
      [id, body.role, body.isActive, constituency],
    );
    return NextResponse.json({ user: result.rows[0] });
  } catch (error) {
    console.error("Admin user update failed", error);
    return NextResponse.json({ error: "Unable to update user right now" }, { status: 500 });
  }
}
