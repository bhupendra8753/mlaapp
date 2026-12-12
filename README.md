# Jan Samvad — Constituency Transparency Portal

Jan Samvad is a role-based public accountability and constituency management portal built for the FY 2026–27 budget year. It provides a unified view of MP/MLA budgets, public contracts, work progress, citizen requests, announcements, and administrator operations.

The application uses Next.js App Router, React, PostgreSQL (Neon), server-side session authentication, and Tailwind CSS.

## Table of Contents

- [Core Features](#core-features)
- [Roles and Permissions](#roles-and-permissions)
- [Dashboard Navigation](#dashboard-navigation)
- [Citizen Request Workflow](#citizen-request-workflow)
- [Contract and Progress Model](#contract-and-progress-model)
- [Database](#database)
- [API Routes](#api-routes)
- [Authentication and Security](#authentication-and-security)
- [Demo Data and Accounts](#demo-data-and-accounts)
- [Environment Variables](#environment-variables)
- [Local Setup](#local-setup)
- [Available Commands](#available-commands)
- [Project Structure](#project-structure)
- [Deployment](#deployment)
- [Operational Notes](#operational-notes)
- [Troubleshooting](#troubleshooting)

## Core Features

### Public constituency transparency

- View active MP and MLA representatives.
- Filter the citizen experience by MP or MLA and select a representative.
- View FY 2026–27 budget allocations.
- See committed contract totals, spending totals, and remaining amounts.
- Search contracts by title or category.
- View contract category, contractor, assigned representative, status, cost, amount spent, and average stage progress.
- Review recent citizen submissions and their current status.
- Display active, scheduled announcements in a public popup.

### Citizen self-service

- Submit three types of requests:
  - `QUERY`
  - `ISSUE`
  - `EXPECTATION`
- Provide a title, location, and detailed description.
- Track submissions in a dedicated **My Submissions** view.
- See pending, assigned, in-progress, and resolved states.
- See the assigned representative, if one has been selected.

### MP and MLA views

- View only data belonging to the signed-in representative.
- See MP/MLA yearly allocation for FY 2026–27.
- Review contracts assigned to that representative.
- Review submissions assigned to that representative.
- View spending, remaining budget, and contract progress.
- Search and browse assigned contracts.

### Administrator operations

Administrators have six dedicated dashboard sections:

1. **Overview** — summary KPIs, contracts, and recent submissions.
2. **Budgets** — set FY 2026–27 allocation for active MP/MLA accounts.
3. **Contracts** — create contracts and update their status or total cost.
4. **Submissions** — review citizen requests and assign/resolve them.
5. **Users** — create accounts and manage roles and access.
6. **News** — publish announcements and activate or deactivate them.

Administrator capabilities include:

- Create MP, MLA, citizen, and administrator accounts.
- Hash passwords with bcrypt before storage.
- Change user roles.
- Assign constituencies to MP/MLA accounts.
- Activate or deactivate accounts.
- Prevent the current administrator from changing their own role or access.
- Keep at least one active administrator account.
- Create contracts with a representative, financial year, cost, dates, category, and status.
- Update contract status and total cost.
- Set or update representative budgets.
- Assign submissions to active MP/MLA representatives.
- Set submission priority, status, and internal administrator notes.
- Publish active announcements with optional start and end dates.

## Roles and Permissions

| Role | Scope | Available permissions |
|---|---|---|
| `ADMIN` | All portal data | Manage budgets, contracts, users, news, and citizen submissions |
| `MP` | Assigned representative data | View own budget, contracts, and assigned submissions |
| `MLA` | Assigned representative data | View own budget, contracts, and assigned submissions |
| `USER` | Own submissions and public representative data | Select MP/MLA representatives, view public transparency data, create requests |

The session is checked on every protected API request. User roles are also revalidated against the active database record.

## Dashboard Navigation

### Shared dashboard behavior

- A responsive left sidebar becomes a mobile drawer on smaller screens.
- The header shows the current financial year and active section.
- The notification bell opens an active announcement popup.
- Sign out deletes the session cookie.
- Unauthorized API responses redirect to `/login`.
- Loading and database-unavailable states are shown in the dashboard.
- Money is formatted in Indian notation: crores (`Cr`), lakhs (`L`), or rupees.

### Administrator navigation

`Overview`, `Budgets`, `Contracts`, `Submissions`, `Users`, `News`.

### MP/MLA navigation

`Overview`, `My Submissions`, `Contracts`, `Budget`.

MP/MLA “My Submissions” currently displays submissions assigned to that representative.

### Citizen navigation

`Overview`, `My Submissions`, `Transparency`, `Contracts`.

On first load, citizens must choose MP or MLA and select an active representative.

## Citizen Request Workflow

1. An authenticated `USER` opens Query, Issue, or Expectation submission.
2. The application validates title, location, description, and request type.
3. A submission is created with status `PENDING_REVIEW`.
4. An administrator reviews the submission.
5. The administrator may:
   - assign an active MP or MLA;
   - set priority to `LOW`, `MEDIUM`, or `HIGH`;
   - add administrator notes;
   - set status to `ASSIGNED`, `IN_PROGRESS`, or `RESOLVED`.
6. Citizen users see status and assigned representative in **My Submissions**.

Submissions cannot be assigned to an inactive or non-MP/non-MLA account.
When a status is `ASSIGNED` or `IN_PROGRESS`, an assignment must be present.

## Contract and Progress Model

### Contract statuses

| Status | Meaning |
|---|---|
| `PENDING` | Contract is awaiting issuance or initial processing |
| `ISSUED` | Contract has been issued |
| `IN_PROGRESS` | Work is being executed |
| `COMPLETED` | Contract work is complete |

### Stage statuses

| Status | Meaning |
|---|---|
| `PENDING` | Stage is not started |
| `IN_PROGRESS` | Stage is underway |
| `COMPLETED` | Stage is complete |

Contract progress displayed in the dashboard is the average `progress_percent` across all stages associated with the contract. Total contract spend is the sum of `amount_spent` across stages.

The API currently creates and updates contract headers; stage creation and stage edits are not exposed through a dedicated public API route. Stage records are created by the development seeder or must be maintained directly in PostgreSQL.

## Database

The app uses PostgreSQL through `pg`/`Pool` and Neon. Schema setup is performed by `initializeSchema()` in `lib/schema.ts`.

`initializeSchema()` creates missing enums and tables using `CREATE TYPE` guards and `CREATE TABLE IF NOT EXISTS`. It does not provide destructive migrations or schema downgrades.

The database connection:

- uses `DATABASE_URL_UNPOOLED` before `DATABASE_URL` in development;
- uses `DATABASE_URL` in production;
- changes `sslmode=require` to `sslmode=verify-full`;
- uses a custom IPv4/IPv6 DNS fallback for network resolution;
- caches the connection pool outside production for hot reload support.

## Database Tables

### PostgreSQL enums

#### `app_role`

| Value | Purpose |
|---|---|
| `ADMIN` | Full administrative account |
| `MP` | Member of Parliament account |
| `MLA` | Member of Legislative Assembly account |
| `USER` | Citizen account |

#### `contract_status`

`PENDING`, `ISSUED`, `IN_PROGRESS`, `COMPLETED`.

#### `stage_status`

`PENDING`, `IN_PROGRESS`, `COMPLETED`.

#### `submission_type`

`QUERY`, `ISSUE`, `EXPECTATION`.

#### `submission_status`

`PENDING_REVIEW`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`.

### `users`

Stores authentication and portal accounts.

| Column | Type | Constraints / behavior |
|---|---|---|
| `id` | `serial` | Primary key |
| `name` | `text` | Required, 2–120 characters when created by admin |
| `email` | `text` | Required, unique, normalized to lowercase by admin/API |
| `password_hash` | `text` | Required bcrypt password hash |
| `role` | `app_role` | Required |
| `constituency` | `text` | Nullable; required for MP/MLA |
| `designation` | `text` | Optional |
| `is_active` | `boolean` | Defaults to `true` |
| `created_at` | `timestamptz` | Defaults to current time |

### `budgets`

Stores annual allocations for representatives.

| Column | Type | Constraints / behavior |
|---|---|---|
| `id` | `serial` | Primary key |
| `representative_id` | `int` | Foreign key to `users(id)`, cascade on delete |
| `financial_year` | `text` | Required; commonly `2026-27` |
| `allocated_amount` | `bigint` | Defaults to `50000000` |
| `updated_by` | `int` | Optional foreign key to `users(id)` |
| `updated_at` | `timestamptz` | Updated by budget operations |

The combination of `representative_id` and `financial_year` is unique.

### `contracts`

Stores public project and contract headers.

| Column | Type | Constraints / behavior |
|---|---|---|
| `id` | `serial` | Primary key |
| `title` | `text` | Required; 2–180 characters through API |
| `description` | `text` | Defaults to empty; maximum 5000 characters through API |
| `category` | `text` | Required; maximum 100 characters |
| `contractor_name` | `text` | Required; maximum 180 characters |
| `representative_id` | `int` | Foreign key to MP/MLA `users(id)` |
| `financial_year` | `text` | Required |
| `total_cost` | `bigint` | Required, non-negative through API |
| `status` | `contract_status` | Defaults to `ISSUED` |
| `start_date` | `date` | Optional |
| `expected_end_date` | `date` | Optional; must not precede start date |
| `created_by` | `int` | Optional foreign key to `users(id)` |
| `created_at` | `timestamptz` | Defaults to current time |
| `updated_at` | `timestamptz` | Updated on contract changes |

### `contract_stages`

Stores contract execution stages and spending.

| Column | Type | Constraints / behavior |
|---|---|---|
| `id` | `serial` | Primary key |
| `contract_id` | `int` | Foreign key to `contracts(id)`, cascade on delete |
| `stage_order` | `int` | Stage sequence |
| `title` | `text` | Required |
| `description` | `text` | Defaults to empty |
| `status` | `stage_status` | Defaults to `PENDING` |
| `progress_percent` | `int` | Defaults to `0` |
| `amount_spent` | `bigint` | Defaults to `0` |
| `pending_works` | `text` | Defaults to empty |
| `attachment_url` | `text` | Optional attachment reference |
| `updated_at` | `timestamptz` | Defaults to current time |

### `submissions`

Stores citizen queries, issues, and expectations.

| Column | Type | Constraints / behavior |
|---|---|---|
| `id` | `serial` | Primary key |
| `type` | `submission_type` | Required |
| `title` | `text` | Required; maximum 120 characters through citizen API |
| `description` | `text` | Required; maximum 2000 characters |
| `location` | `text` | Required; maximum 160 characters |
| `attachment_url` | `text` | Optional reference |
| `created_by` | `int` | Foreign key to citizen `users(id)` |
| `assigned_to` | `int` | Nullable MP/MLA foreign key |
| `status` | `submission_status` | Defaults to `PENDING_REVIEW` |
| `priority` | `text` | Optional `LOW`, `MEDIUM`, or `HIGH` |
| `admin_notes` | `text` | Optional internal notes; maximum 2000 characters |
| `representative_response` | `text` | Optional representative response |
| `created_at` | `timestamptz` | Defaults to current time |
| `updated_at` | `timestamptz` | Updated on review changes |

### `news_popups`

Stores dashboard announcements.

| Column | Type | Constraints / behavior |
|---|---|---|
| `id` | `serial` | Primary key |
| `title` | `text` | Required; 2–160 characters through API |
| `content` | `text` | Required; maximum 5000 characters |
| `image_url` | `text` | Optional image reference |
| `is_active` | `boolean` | Defaults to `true` |
| `starts_at` | `timestamptz` | Optional schedule start |
| `ends_at` | `timestamptz` | Optional schedule end |
| `created_by` | `int` | Optional foreign key to `users(id)` |
| `created_at` | `timestamptz` | Defaults to current time |
| `updated_at` | `timestamptz` | Updated on activation/deactivation |

An announcement is public only when `is_active=true` and, if set, the current time is within `starts_at`/`ends_at`.

## API Routes

All dashboard and administrative operations use JSON requests or Next.js route handlers.

| Method | Route | Authentication / authorization | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Validate email/password and create an 8-hour signed session |
| `POST` | `/api/auth/logout` | Public | Clear the session cookie |
| `GET` | `/api/dashboard` | Any authenticated role | Load role-filtered representatives, contracts, submissions, news, and admin data |
| `POST` | `/api/submissions` | `USER` only | Create a citizen query, issue, or expectation |
| `PATCH` | `/api/admin/budgets` | `ADMIN` | Create or update an MP/MLA FY 2026–27 budget |
| `POST` | `/api/admin/contracts` | `ADMIN` | Create a contract |
| `PATCH` | `/api/admin/contracts` | `ADMIN` | Update contract status and/or total cost |
| `POST` | `/api/admin/news` | `ADMIN` | Publish an announcement |
| `PATCH` | `/api/admin/news` | `ADMIN` | Activate or deactivate an announcement |
| `POST` | `/api/admin/users` | `ADMIN` | Create a user account |
| `PATCH` | `/api/admin/users` | `ADMIN` | Change role, constituency, or account access |
| `PATCH` | `/api/admin/submissions` | `ADMIN` | Assign, prioritize, annotate, or change submission status |
| `POST` | `/api/seed` | Development only | Initialize schema and insert demo data |

### API response conventions

Successful mutating routes normally return `200 OK` or `201 Created` with an affected object.

Common errors include:

- `400` for invalid JSON or invalid field values.
- `401` for missing or invalid authentication.
- `403` for a valid session with insufficient role permissions.
- `404` for unknown records or unavailable development seeding.
- `409` for duplicate emails or preventing the removal of the last administrator.
- `500` for unexpected server or database write failures.
- `503` for database unavailability or login service configuration problems.

## Authentication and Security

- Passwords are hashed with `bcryptjs` using cost factor `12`.
- Login searches email case-insensitively.
- A successful login sets an HTTP-only `session` cookie.
- Session tokens are signed JWTs using HS256.
- Session lifetime is eight hours (`28800` seconds).
- Cookies use `sameSite=lax`, `path=/`, `secure=true` in production, and `httpOnly=true`.
- The default development JWT secret is `development-only-secret-change-before-production`; production must set `AUTH_SECRET`.
- Session payload identity is revalidated against the `users` table and must match role and active status.
- API routes enforce role checks independently of the UI.
- Database availability failures may return `503` instead of exposing internal errors.
- No password reset, MFA, account lockout, audit log, or public registration flow is currently implemented.
- Attachment fields exist in the schema, but no dedicated upload or attachment API is currently implemented.

## Demo Data and Accounts

The demo seeder is available only when `NODE_ENV=development`.

Start the app, then seed the database:

```bash
curl -X POST http://localhost:3000/api/seed
```

The request initializes missing schema objects and creates or updates:

- an admin account;
- one MP account;
- one MLA account;
- one citizen account;
- FY 2026–27 budgets;
- four demo contracts;
- contract stages;
- citizen submissions;
- one active budget review announcement.

The seed endpoint returns these demo accounts:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@civic.gov.in` | `Demo@123` |
| MP | `mp@civic.gov.in` | `Demo@123` |
| MLA | `mla@civic.gov.in` | `Demo@123` |
| Citizen | `citizen@civic.gov.in` | `Demo@123` |

The login page pre-fills the citizen demo credentials for development convenience.

> Demo accounts and credentials are for development/testing only. Change or remove them before exposing a production environment.

## Environment Variables

Create a local `.env.local` file. Next.js loads it for development.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Pooled PostgreSQL/Neon connection used in production and as a fallback |
| `DATABASE_URL_UNPOOLED` | Recommended in development | Direct/unpooled connection used for local development |
| `AUTH_SECRET` | Yes in production | HS256 JWT signing secret; use a high-entropy random value |
| `NODE_ENV` | Managed by Next.js | Enables the development seed route and database pool behavior |

Example format:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
DATABASE_URL_UNPOOLED="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
AUTH_SECRET="replace-with-a-long-random-secret"
```

Do not commit real environment values. `.env*` files are ignored by the repository except as explicitly permitted.

## Local Setup

### Prerequisites

- Node.js 20 or newer is recommended.
- npm 10 or newer.
- A PostgreSQL database, preferably Neon.
- Environment variables available to the app.

### Installation

```bash
git clone <repository-url>
cd "Booking app"
npm install
cp .env.example .env.local  # only if an env example is available
```

If `.env.example` is not available, create `.env.local` manually as described above.

### Initialize and run

1. Configure `DATABASE_URL` or `DATABASE_URL_UNPOOLED`.
2. Set `AUTH_SECRET`.
3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000`.
5. In development, seed the database:

   ```bash
   curl -X POST http://localhost:3000/api/seed
   ```

6. Sign in using one of the demo accounts.

The schema is initialized by the seed route. The dashboard also depends on the tables existing; production deployments should run `initializeSchema()` or a reviewed migration process before serving requests.

## Available Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |

## Project Structure

```text
.
├── app/
│   ├── api/
│   │   ├── admin/
│   │   │   ├── budgets/route.ts
│   │   │   ├── contracts/route.ts
│   │   │   ├── news/route.ts
│   │   │   ├── submissions/route.ts
│   │   │   └── users/route.ts
│   │   ├── auth/
│   │   │   ├── login/route.ts
│   │   │   └── logout/route.ts
│   │   ├── dashboard/route.ts
│   │   ├── seed/route.ts
│   │   └── submissions/route.ts
│   ├── dashboard/
│   │   ├── admin-panels.tsx
│   │   └── page.tsx
│   ├── login/page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── lib/
│   ├── auth.ts
│   ├── db.ts
│   └── schema.ts
├── public/
├── neon.ts
├── next.config.ts
├── package.json
└── tsconfig.json
```

### Important source files

- `app/page.tsx` redirects `/` to `/login`.
- `app/login/page.tsx` contains the login UI and creates the session through the login API.
- `app/dashboard/page.tsx` contains role-specific dashboard routing and public data views.
- `app/dashboard/admin-panels.tsx` contains admin budget, contract, user, news, and submission panels.
- `app/api/dashboard/route.ts` assembles role-filtered dashboard data.
- `lib/auth.ts` manages JWT cookies, sessions, role checks, and database-session verification.
- `lib/db.ts` configures the PostgreSQL pool and network fallback.
- `lib/schema.ts` initializes enums and tables.
- `app/api/seed/route.ts` seeds development demo data.
- `neon.ts` defines Neon branch/configuration behavior and the private `assets` bucket declaration.

## Deployment

The application can be deployed on platforms that support Next.js and server route handlers, such as Vercel.

Before deployment:

1. Set `DATABASE_URL` to the production pooled Neon connection.
2. Set a strong, unique `AUTH_SECRET`.
3. Initialize the production schema using a controlled migration or a one-time call to `initializeSchema()`.
4. Create at least one real active admin account.
5. Disable or remove demo credentials.
6. Do not expose `/api/seed` in production; the route returns `404` outside development.
7. Configure HTTPS and Neon network access.
8. Confirm the database role used by the app has the required enum, table, insert, update, and foreign-key permissions.

### Recommended deployment checks

```bash
npm run lint
npm run build
npm run start
```

Verify login, role routing, dashboard loading, budget updates, contract creation, submission assignment, and announcement behavior after deployment.

## Operational Notes

- Budgets are explicitly managed for FY `2026-27`.
- New citizen submissions remain `PENDING_REVIEW` until an admin updates them.
- The dashboard uses a selected MP/MLA on the citizen view; MP/MLA and admin views derive scope server-side.
- Contract progress is averaged across stages and capped at 100% in the UI.
- Contract committed totals come from `contracts.total_cost`.
- Spent totals come from `contract_stages.amount_spent`.
- Dashboard KPIs use the selected or role-filtered contracts.
- The database seeder is intentionally not production-safe.
- The app has no HTTP audit trail for administrative changes; only the `updated_at`/`updated_by` fields and row state provide limited traceability.
- The schema supports image and attachment URLs, but the UI and API do not currently upload files.
- The UI does not implement password reset or account self-registration.

## Troubleshooting

### Database temporarily unavailable

- Confirm `DATABASE_URL` and/or `DATABASE_URL_UNPOOLED`.
- Confirm `sslmode=require` or the equivalent Neon connection settings.
- Confirm Neon networking and database availability.
- Check server logs for DNS, pool, or PostgreSQL errors.

### Login fails

- Confirm that a user exists with the entered email.
- Confirm `is_active=true`.
- Confirm the password was generated for the account.
- Set `AUTH_SECRET` consistently across production instances.
- Reseed in development only if demo accounts are missing.

### Seed route returns `404`

The seed route is disabled outside `NODE_ENV=development`. Set the runtime to development and restart, or initialize demo data through a controlled migration/bootstrap process.

### MP/MLA budget or contract is missing

- Confirm the account role is `MP` or `MLA`.
- Confirm the account is active.
- Confirm it has a constituency.
- Confirm the contract or budget row references its `id`.

### Citizen cannot submit

- Confirm the session role is `USER`.
- Confirm title, location, and description are present and within limits.
- Confirm the submission type is `QUERY`, `ISSUE`, or `EXPECTATION`.

### Admin cannot update another active admin

This is intentionally restricted to preserve at least one active administrator and prevent the current session from removing its own administrative access.
