import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/auth";
import { db } from "@/lib/db";

const statuses = ["PENDING_REVIEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED"];
const priorities = ["LOW", "MEDIUM", "HIGH"];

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
  const assignedTo = body.assignedTo === null || body.assignedTo === "" ? null : Number(body.assignedTo);
  const status = body.status;
  const priority = body.priority;
  const adminNotes = body.adminNotes;
  if (
    !Number.isInteger(id) ||
    id < 1 ||
    (assignedTo !== null && (!Number.isInteger(assignedTo) || assignedTo < 1)) ||
    typeof status !== "string" ||
    !statuses.includes(status) ||
    typeof priority !== "string" ||
    !priorities.includes(priority) ||
    typeof adminNotes !== "string" ||
    adminNotes.length > 2000
  ) {
    return NextResponse.json({ error: "Provide valid assignment, status, priority, and admin notes" }, { status: 400 });
  }
  if (assignedTo === null && ["ASSIGNED", "IN_PROGRESS"].includes(status)) {
    return NextResponse.json({ error: "Assign the submission to a representative before setting this status" }, { status: 400 });
  }

  try {
    if (assignedTo !== null) {
      const representative = await db.query(
        "select id from users where id=$1 and role in ('MP','MLA') and is_active=true",
        [assignedTo],
      );
      if (!representative.rows[0]) {
        return NextResponse.json({ error: "Select an active MP or MLA" }, { status: 400 });
      }
    }

    const updated = await db.query(
      `update submissions set assigned_to=$2,status=$3,priority=$4,admin_notes=$5,updated_at=now()
       where id=$1 returning *`,
      [id, assignedTo, status, priority, adminNotes.trim() || null],
    );
    if (!updated.rows[0]) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    const result = await db.query(
      `select s.*,cu.name as citizen_name,ru.name as representative_name
       from submissions s join users cu on cu.id=s.created_by
       left join users ru on ru.id=s.assigned_to where s.id=$1`,
      [id],
    );
    return NextResponse.json({ submission: result.rows[0] });
  } catch (error) {
    console.error("Admin submission update failed", error);
    return NextResponse.json({ error: "Unable to update submission right now" }, { status: 500 });
  }
}
