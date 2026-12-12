import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: NextRequest) {
  const auth = await getApiSession();
  if (!auth.ok) return auth.response;
  const session = auth.session;
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "USER") return NextResponse.json({ error: "Only citizens can submit requests" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const type = String(body.type || "QUERY").toUpperCase();
  if (!["QUERY", "ISSUE", "EXPECTATION"].includes(type)) {
    return NextResponse.json({ error: "Invalid submission type" }, { status: 400 });
  }
  if (
    typeof body.title !== "string" ||
    typeof body.description !== "string" ||
    typeof body.location !== "string" ||
    !body.title.trim() ||
    !body.description.trim() ||
    !body.location.trim() ||
    body.title.length > 120 ||
    body.description.length > 2000 ||
    body.location.length > 160
  ) {
    return NextResponse.json({ error: "Title, description and location are required" }, { status: 400 });
  }

  try {
    const result = await db.query(`insert into submissions(type,title,description,location,created_by,status)
      values($1,$2,$3,$4,$5,'PENDING_REVIEW') returning *`,
      [type, body.title.trim(), body.description.trim(), body.location.trim(), session.id]);
    return NextResponse.json({ submission: result.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("Citizen submission creation failed", error);
    return NextResponse.json({ error: "Unable to submit request right now" }, { status: 503 });
  }
}
