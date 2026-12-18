# EduCore ERP — Supabase-Free Production Architecture Specification

## 1. Approved Target Architecture

EduCore ERP replaces all Supabase client dependencies and browser `localStorage` persistence with a portable, free-tier-ready, multi-tenant architecture:

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend** | Next.js 15 App Router, React 19, TypeScript, Tailwind CSS | Preserved UI, modular components, server/client separation |
| **Database** | **Neon (Lakebase PostgreSQL 18)** | Shared multi-tenant relational DB with copy-on-write branching (`production`, `dev`, `test`) |
| **Authentication** | **Better Auth (`better-auth`)** on PostgreSQL | HTTP-only cookie sessions, scrypt password hashing, Login ID / username + email auth |
| **Tenant Isolation** | PostgreSQL **Row Level Security (`FORCE ROW LEVEL SECURITY`)** + `educore_app` DB role | Transaction-local `SET LOCAL` GUCs verified by the Postgres kernel |
| **File Storage** | **Cloudflare R2** (private bucket) | Student documents, logos, report cards/receipts accessed strictly via short-lived signed URLs |
| **Hosting** | **Cloudflare Workers** (via OpenNext compatibility testing) / Node.js / Docker VPS | Serverless edge or portable container hosting |

> **Free-Tier Design Constraints (No Overpromising Capacity):**
> Target initial budgets are Neon Free (`1 GB` storage per project, `100 CU-hours/month`), Cloudflare R2 Free (`10 GB-month`), and Cloudflare Workers Free (`100,000 requests/day`, `10 ms` CPU time/request). Queries use server-side pagination, targeted composite indexes, minimal column selection, and connection pooling. These limits fit pilot and early onboarding workloads and must be scaled on paid tiers as tenant concurrency grows.

---

## 2. Multi-Tenant Data Flow & Defense-in-Depth Security

```mermaid
flowchart TD
    Browser["Browser Client (Zero Secrets, HTTP-Only Session Cookie)"]
    API["Next.js App Router API / Server Actions"]
    Auth["Better Auth (PostgreSQL scrypt + Session Verification)"]
    Resolver["Server Tenant Resolver (institution_memberships + user_profiles)"]
    PoolApp["Pooled Connection as Restricted Role: educore_app (NOBYPASSRLS)"]
    PgRLS["PostgreSQL 18 Kernel: FORCE ROW LEVEL SECURITY + SET LOCAL Context"]
    R2["Cloudflare R2 Private Bucket (Signed Upload/Download URLs)"]

    Browser -->|"HTTPS Request + Session Cookie"| API
    API -->|"Validate Session"| Auth
    Auth -->|"Verified userId"| Resolver
    Resolver -->|"Verify Membership & Role (403 on Tampered institution_id)"| PoolApp
    PoolApp -->|"BEGIN; SET LOCAL app.current_institution_id / current_user_id"| PgRLS
    API -->|"Verified Staff/Student Access"| R2
```

### Four Security Guarantees
1. **Server-Side Session Verification**: Every protected route verifies the Better Auth session cookie on the server (`auth.api.getSession`). Plaintext passwords are never stored; Better Auth hashes credentials with scrypt inside the PostgreSQL `"account"` table.
2. **Never Trust Client-Supplied `institution_id`**: Even if a request body, query string, or header proposes an `institution_id`, `resolveVerifiedTenantContext` validates an active row in `institution_memberships` for the authenticated `user_id` before proceeding. Cross-tenant tampering triggers `403 Forbidden` and writes an immutable entry to `audit_logs`.
3. **Restricted Non-Bypass Database Role (`educore_app`)**: Tenant-scoped application queries connect as `educore_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`), preventing any accidental `BYPASSRLS` or `RESET ROLE` escalation.
4. **Transaction-Local RLS Enforcement**: `withTenantTransaction` executes `set_config(..., true)` inside a `BEGIN ... COMMIT` block so connection poolers (`-pooler`) never leak tenant GUCs across pooled connections or HTTP requests.

---

## 3. Database Schema & Tenant-Safe Integrity Rules

- **Identifiers & Money**: All primary keys use `UUID` (or Better Auth `TEXT` IDs for `"user"`/`"session"`/`"account"`/`"verification"`). All monetary amounts (tuition fees, discounts, fee collections, refunds, SaaS subscriptions) use integer **paise** (`BIGINT`, e.g., ₹500.00 = `50000`) with `CHECK (amount_paise >= 0)` constraints.
- **Composite Foreign Keys**: Tenant-owned child tables use `(institution_id, parent_id)` composite foreign keys referencing `UNIQUE (institution_id, id)` on parent tables, preventing cross-tenant relationship linking even at the database schema level.
- **Student Login Model**: Institutions issue and reset Student User IDs (`username` scoped cleanly with institution selection on login) backed by Better Auth scrypt hashes and a linked `institution_memberships` (`role_code = 'STUDENT'`, `student_id`) row. Parents share the unified Student & Parent portal view.

---

## 4. Environment Separation & Portability

- **Branches**:
  - `production`: Linked default Neon branch — never modified directly by automated dev/test scripts.
  - `dev`: Isolated Neon development branch (`br-green-mode-biqdop7k`) used for migration verification, seeding, and integration testing.
  - `test`: Ephemeral or dedicated branch for automated CI/isolation tests.
- **Database Driver Strategy**: Server-side queries use standard `pg` connection pooling (`DATABASE_APP_URL` for RLS-enforced app queries, `DATABASE_URL_UNPOOLED` for SQL migrations, and `@neondatabase/serverless` compatibility where edge/HTTP fetch is required on Cloudflare Workers/Hyperdrive).
