import { db } from "./db";

export async function initializeSchema() {
  await db.query(`
    do $$ begin
      if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where t.typname='app_role' and n.nspname='public') then
        create type app_role as enum ('ADMIN','MP','MLA','USER');
      end if;
    end $$;
    do $$ begin
      if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where t.typname='contract_status' and n.nspname='public') then
        create type contract_status as enum ('PENDING','ISSUED','IN_PROGRESS','COMPLETED');
      end if;
    end $$;
    do $$ begin
      if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where t.typname='stage_status' and n.nspname='public') then
        create type stage_status as enum ('PENDING','IN_PROGRESS','COMPLETED');
      end if;
    end $$;
    do $$ begin
      if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where t.typname='submission_type' and n.nspname='public') then
        create type submission_type as enum ('QUERY','ISSUE','EXPECTATION');
      end if;
    end $$;
    do $$ begin
      if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where t.typname='submission_status' and n.nspname='public') then
        create type submission_status as enum ('PENDING_REVIEW','ASSIGNED','IN_PROGRESS','RESOLVED');
      end if;
    end $$;

    create table if not exists users (
      id serial primary key, name text not null, email text unique not null,
      password_hash text not null, role app_role not null,
      constituency text, designation text, is_active boolean not null default true,
      created_at timestamptz not null default now()
    );
    create table if not exists budgets (
      id serial primary key, representative_id int not null references users(id) on delete cascade,
      financial_year text not null, allocated_amount bigint not null default 50000000,
      updated_by int references users(id), updated_at timestamptz not null default now(),
      unique(representative_id, financial_year)
    );
    create table if not exists contracts (
      id serial primary key, title text not null, description text not null default '', category text not null,
      contractor_name text not null, representative_id int not null references users(id),
      financial_year text not null, total_cost bigint not null, status contract_status not null default 'ISSUED',
      start_date date, expected_end_date date, created_by int references users(id),
      created_at timestamptz not null default now(), updated_at timestamptz not null default now()
    );
    create table if not exists contract_stages (
      id serial primary key, contract_id int not null references contracts(id) on delete cascade,
      stage_order int not null, title text not null, description text not null default '',
      status stage_status not null default 'PENDING', progress_percent int not null default 0,
      amount_spent bigint not null default 0, pending_works text not null default '',
      attachment_url text, updated_at timestamptz not null default now()
    );
    create table if not exists submissions (
      id serial primary key, type submission_type not null, title text not null, description text not null,
      location text not null, attachment_url text, created_by int not null references users(id),
      assigned_to int references users(id), status submission_status not null default 'PENDING_REVIEW',
      priority text, admin_notes text, representative_response text,
      created_at timestamptz not null default now(), updated_at timestamptz not null default now()
    );
    create table if not exists news_popups (
      id serial primary key, title text not null, content text not null, image_url text,
      is_active boolean not null default true, starts_at timestamptz, ends_at timestamptz,
      created_by int references users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
    );
  `);
}
