import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/auth";
import { db } from "@/lib/db";

function parseDate(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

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

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const startsAt = parseDate(body.startsAt);
  const endsAt = parseDate(body.endsAt);
  if (
    title.length < 2 ||
    title.length > 160 ||
    !content ||
    content.length > 5000 ||
    startsAt === undefined ||
    endsAt === undefined ||
    (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt))
  ) {
    return NextResponse.json({ error: "Enter a title, content, and valid announcement dates" }, { status: 400 });
  }

  try {
    const result = await db.query(
      `insert into news_popups(title,content,is_active,starts_at,ends_at,created_by)
       values($1,$2,true,$3,$4,$5)
       returning id,title,content,is_active,starts_at,ends_at,created_at`,
      [title, content, startsAt, endsAt, session.id],
    );
    return NextResponse.json({ announcement: result.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("Admin announcement creation failed", error);
    return NextResponse.json({ error: "Unable to create announcement right now" }, { status: 500 });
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
  if (!Number.isInteger(id) || id < 1 || typeof body.isActive !== "boolean") {
    return NextResponse.json({ error: "Provide a valid announcement and active state" }, { status: 400 });
  }

  try {
    const result = await db.query(
      "update news_popups set is_active=$2,updated_at=now() where id=$1 returning id,title,content,is_active,starts_at,ends_at,created_at",
      [id, body.isActive],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
    return NextResponse.json({ announcement: result.rows[0] });
  } catch (error) {
    console.error("Admin announcement update failed", error);
    return NextResponse.json({ error: "Unable to update announcement right now" }, { status: 500 });
  }
}
