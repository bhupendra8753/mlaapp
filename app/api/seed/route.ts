import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { initializeSchema } from "@/lib/schema";

export async function POST() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await initializeSchema();
  const passwordHash = await bcrypt.hash("Demo@123", 12);

  const users = [
    ["Admin Desk", "admin@civic.gov.in", "ADMIN", null, "State Administration"],
    ["Arjun Rao", "mp@civic.gov.in", "MP", "Nashik Parliamentary Constituency", "Member of Parliament"],
    ["Meera Joshi", "mla@civic.gov.in", "MLA", "Andheri East Assembly", "Member of Legislative Assembly"],
    ["Aarav Citizen", "citizen@civic.gov.in", "USER", null, null],
  ] as const;

  const ids: number[] = [];
  for (const [name, email, role, constituency, designation] of users) {
    const r = await db.query(`insert into users(name,email,password_hash,role,constituency,designation)
      values($1,$2,$3,$4,$5,$6)
      on conflict (email) do update set name=excluded.name, role=excluded.role,
      constituency=excluded.constituency, designation=excluded.designation
      returning id`, [name,email,passwordHash,role,constituency,designation]);
    ids.push(r.rows[0].id);
  }
  const [adminId, mpId, mlaId, userId] = ids;

  await db.query(`insert into budgets(representative_id,financial_year,allocated_amount,updated_by)
    values($1,'2026-27',50000000,$3),($2,'2026-27',50000000,$3)
    on conflict(representative_id,financial_year) do update set allocated_amount=excluded.allocated_amount`, [mpId,mlaId,adminId]);

  const contracts = [
    ["Ward 7 Drinking Water Network","Replace old pipelines and add 240 household connections","Infrastructure","Shivam Civil Works",mpId,"2026-27",8500000,"IN_PROGRESS", "2026-04-10","2026-11-30",adminId],
    ["Solar Street Lighting Upgrade","Install 320 smart solar street lights across four wards","Utilities","Surya Energy Ltd",mlaId,"2026-27",6200000,"ISSUED", "2026-06-01","2026-12-15",adminId],
    ["Government Primary School Renovation","Classroom repair, accessibility ramp and digital lab","Education","Buildwell Infra",mlaId,"2026-27",4800000,"COMPLETED", "2026-02-01","2026-08-31",adminId],
    ["Urban Community Health Centre","Renovate OPD and procure essential diagnostic equipment","Healthcare","Nirmala Projects",mpId,"2026-27",7500000,"PENDING", "2026-09-01","2027-02-28",adminId],
  ];

  for (const c of contracts) {
    const existingContract = await db.query("select id from contracts where title=$1 and financial_year=$2 limit 1", [c[0], c[5]]);
    let contractId: number;
    if (existingContract.rows.length) {
      contractId = existingContract.rows[0].id;
    } else {
      const r = await db.query(`insert into contracts(title,description,category,contractor_name,representative_id,financial_year,total_cost,status,start_date,expected_end_date,created_by)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`, c);
      contractId = r.rows[0].id;
    }
    const existing = await db.query("select count(*)::int as count from contract_stages where contract_id=$1", [contractId]);
    if (existing.rows[0].count === 0) {
      await db.query(`insert into contract_stages(contract_id,stage_order,title,description,status,progress_percent,amount_spent,pending_works)
        values ($1,1,'Planning & Survey','Field survey and bill of quantities','COMPLETED',100,300000,'No pending work'),
               ($1,2,'Procurement','Vendor mobilisation and material procurement','IN_PROGRESS',65,500000,'Balance 35% material delivery'),
               ($1,3,'Execution','On-site works and quality inspection','PENDING',20,100000,'Execution awaiting safety clearance')`, [contractId]);
    }
  }

  const submissionSeed = [
    ["ISSUE","Uncollected garbage near Ward 7 market","Daily waste collection has stopped for four days.","Ward 7, Station Road",userId,mpId,"ASSIGNED","HIGH","Assigned for immediate field review.","Representative team scheduled a site visit."],
    ["QUERY","Status of smart street light tender","Please share the timeline for 320 proposed lights.","Sector 12",userId,mlaId,"IN_PROGRESS","MEDIUM","Technical and procurement team notified.","Procurement process is under review."],
    ["EXPECTATION","Create a mobile health camp","Monthly camp for senior citizens and women.","Community Hall Ward 4",userId,mpId,"PENDING_REVIEW","LOW","Awaiting constituency prioritisation.",null],
  ];
  for (const s of submissionSeed) {
    const existingSubmission = await db.query("select id from submissions where title=$1 and created_by=$2 limit 1", [s[1], s[4]]);
    if (!existingSubmission.rows.length) {
      await db.query(`insert into submissions(type,title,description,location,created_by,assigned_to,status,priority,admin_notes,representative_response)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, s);
    }
  }

  const existingNews = await db.query("select id from news_popups where title=$1 limit 1", ["Public Budget Review Meeting"]);
  if (!existingNews.rows.length) {
    await db.query(`insert into news_popups(title,content,is_active,starts_at,ends_at,created_by)
      values($1,$2,true,now()-interval '1 day',now()+interval '30 days',$3)`, ["Public Budget Review Meeting","Citizens are invited to the FY 2026–27 constituency budget review on 18 December at 11:00 AM.",adminId]);
  }

  return NextResponse.json({ ok: true, accounts: { admin: "admin@civic.gov.in", mp: "mp@civic.gov.in", mla: "mla@civic.gov.in", user: "citizen@civic.gov.in", password: "Demo@123" } });
}
