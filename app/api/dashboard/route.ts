import { NextResponse } from "next/server";
import { getApiSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const auth = await getApiSession();
  if (!auth.ok) return auth.response;
  const session = auth.session;
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [representatives, contracts, submissions, news, adminNews, users] = await Promise.all([
      db.query(`select u.id,u.name,u.role,u.constituency,coalesce(b.allocated_amount,50000000) allocated_amount,
        coalesce((select sum(c.total_cost) from contracts c where c.representative_id=u.id),'0'::numeric) committed,
        coalesce((select sum(s.amount_spent) from contract_stages s join contracts c on c.id=s.contract_id where c.representative_id=u.id),'0'::numeric) spent
        from users u left join budgets b on b.representative_id=u.id and b.financial_year='2026-27'
        where u.role in ('MP','MLA') and u.is_active=true
        and ($1 not in ('MP','MLA') or u.id=$2)
        order by u.role,u.name`, [session.role, session.id]),
      db.query(`select c.*,u.name as representative_name,u.role as representative_role,c.representative_id,
        coalesce((select sum(s.amount_spent) from contract_stages s where s.contract_id=c.id),0) spent,
        coalesce((select sum(s.progress_percent)/nullif(count(s.id),0) from contract_stages s where s.contract_id=c.id),0) progress
        from contracts c join users u on u.id=c.representative_id
        where $1 not in ('MP','MLA') or c.representative_id=$2
        order by c.created_at desc`, [session.role, session.id]),
      db.query(`select s.*,cu.name as citizen_name,ru.name as representative_name
        from submissions s join users cu on cu.id=s.created_by left join users ru on ru.id=s.assigned_to
        where $1='ADMIN' or ($1='USER' and s.created_by=$2) or ($1 in ('MP','MLA') and s.assigned_to=$2)
        order by s.created_at desc`, [session.role, session.id]),
      db.query(`select * from news_popups where is_active=true and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>=now()) order by created_at desc`),
      db.query(`select * from news_popups where $1='ADMIN' order by created_at desc`, [session.role]),
      db.query(`select id,name,email,role,constituency,designation,is_active,created_at from users where $1='ADMIN' order by created_at desc`, [session.role]),
    ]);

    return NextResponse.json({
      session,
      representatives: representatives.rows,
      contracts: contracts.rows,
      submissions: submissions.rows,
      news: news.rows,
      adminNews: adminNews.rows,
      users: users.rows,
    });
  } catch (error) {
    console.error("Dashboard database error", error);
    return NextResponse.json(
      { error: "Database temporarily unavailable. Please try again." },
      { status: 503 },
    );
  }
}
