import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/auth";
import { db } from "@/lib/db";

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

  const representativeId = Number(body.representativeId);
  const amount = body.allocatedAmount;
  const financialYear = body.financialYear ?? "2026-27";
  if (
    !Number.isInteger(representativeId) ||
    representativeId < 1 ||
    typeof amount !== "string" ||
    !/^\d{1,18}$/.test(amount) ||
    !/^\d{4}-\d{2}$/.test(String(financialYear))
  ) {
    return NextResponse.json({ error: "Provide a valid representative, budget amount, and financial year" }, { status: 400 });
  }

  try {
    const updated = await db.query(
      `insert into budgets(representative_id,financial_year,allocated_amount,updated_by,updated_at)
       select id,$2,$3,$4,now() from users where id=$1 and role in ('MP','MLA') and is_active=true
       on conflict (representative_id,financial_year)
       do update set allocated_amount=excluded.allocated_amount,updated_by=excluded.updated_by,updated_at=now()
       returning representative_id,financial_year,allocated_amount`,
      [representativeId, financialYear, amount, session.id],
    );
    if (!updated.rows[0]) {
      return NextResponse.json({ error: "Active MP or MLA not found" }, { status: 404 });
    }
    return NextResponse.json({ budget: updated.rows[0] });
  } catch (error) {
    console.error("Admin budget update failed", error);
    return NextResponse.json({ error: "Unable to update budget right now" }, { status: 500 });
  }
}
