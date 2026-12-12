import { NextRequest, NextResponse } from "next/server";
import { getApiSession } from "@/lib/auth";
import { db } from "@/lib/db";

const statuses = ["PENDING", "ISSUED", "IN_PROGRESS", "COMPLETED"];

function parseDate(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const dateOnly = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(dateOnly.getTime()) || dateOnly.toISOString().slice(0, 10) !== value ? undefined : value;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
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
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const contractorName = typeof body.contractorName === "string" ? body.contractorName.trim() : "";
  const representativeId = Number(body.representativeId);
  const financialYear = typeof body.financialYear === "string" ? body.financialYear : "";
  const totalCost = body.totalCost;
  const status = body.status;
  const startDate = parseDate(body.startDate);
  const expectedEndDate = parseDate(body.expectedEndDate);
  if (
    title.length < 2 ||
    title.length > 180 ||
    description.length > 5000 ||
    !category ||
    category.length > 100 ||
    !contractorName ||
    contractorName.length > 180 ||
    !Number.isInteger(representativeId) ||
    representativeId < 1 ||
    !/^\d{4}-\d{2}$/.test(financialYear) ||
    typeof totalCost !== "string" ||
    !/^\d{1,18}$/.test(totalCost) ||
    typeof status !== "string" ||
    !statuses.includes(status) ||
    startDate === undefined ||
    expectedEndDate === undefined ||
    (startDate && expectedEndDate && expectedEndDate < startDate)
  ) {
    return NextResponse.json({ error: "Provide valid contract details, dates, cost, status, and representative" }, { status: 400 });
  }

  try {
    const result = await db.query(
      `insert into contracts(title,description,category,contractor_name,representative_id,financial_year,total_cost,status,start_date,expected_end_date,created_by)
       select $1,$2,$3,$4,id,$6,$7,$8,$9,$10,$11
       from users where id=$5 and role in ('MP','MLA') and is_active=true
       returning *`,
      [title, description, category, contractorName, representativeId, financialYear, totalCost, status, startDate, expectedEndDate, session.id],
    );
    if (!result.rows[0]) {
      return NextResponse.json({ error: "Active MP or MLA not found" }, { status: 404 });
    }
    return NextResponse.json({ contract: result.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("Admin contract creation failed", error);
    return NextResponse.json({ error: "Unable to create contract right now" }, { status: 500 });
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
  const status = body.status;
  const totalCost = body.totalCost;
  const hasStatus = status !== undefined;
  const hasTotalCost = totalCost !== undefined;
  if (
    !Number.isInteger(id) ||
    id < 1 ||
    (!hasStatus && !hasTotalCost) ||
    (hasStatus && (typeof status !== "string" || !statuses.includes(status))) ||
    (hasTotalCost && (typeof totalCost !== "string" || !/^\d{1,18}$/.test(totalCost)))
  ) {
    return NextResponse.json({ error: "Provide a valid contract status or total cost" }, { status: 400 });
  }

  try {
    const result = await db.query(
      `update contracts
       set status=coalesce($2::contract_status,status),
           total_cost=coalesce($3::bigint,total_cost),
           updated_at=now()
       where id=$1 returning *`,
      [id, hasStatus ? status : null, hasTotalCost ? totalCost : null],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Contract not found" }, { status: 404 });
    return NextResponse.json({ contract: result.rows[0] });
  } catch (error) {
    console.error("Admin contract update failed", error);
    return NextResponse.json({ error: "Unable to update contract right now" }, { status: 500 });
  }
}
