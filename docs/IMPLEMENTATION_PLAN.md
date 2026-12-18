# EduCore ERP — Phased Supabase-Free Migration Plan

## Phase Overview & Strict Gates

No subsequent phase begins until the current phase passes all automated tests and build checks.

### Phase 1 — Foundation, Auth, Memberships & Tenant RLS (Current)
- **Scope**:
  - Repository audit & Supabase dependency removal (`@supabase/supabase-js` removed).
  - Neon project (`wispy-sound-62049648`) linked with separate `dev` branch.
  - Version-controlled SQL migrations (`migrations/0001`–`0003`): Better Auth core, `institutions`, `institution_settings`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `institution_memberships`, `subscription_plans`, `institution_subscriptions`, `saas_subscription_payments`, `demo_requests`, `audit_logs`.
  - Restricted PostgreSQL role `educore_app` (`NOBYPASSRLS`) and `FORCE ROW LEVEL SECURITY` policies using transaction-local GUCs (`SET LOCAL`).
  - Better Auth configuration (`/api/auth/[...all]`), server-side `resolveVerifiedTenantContext`, `/api/me`, `/api/health`, student institution-scoped server auth, and safe `localStorage` JSON export utility.
- **Exit Gate**:
  - `node scripts/test-phase1.mjs` passes all auth, password-hash, `educore_app` role, and cross-tenant RLS isolation assertions.
  - `npm run build` succeeds cleanly.

### Phase 2 — Core Academic Structure, Students & Fee Ledger Engine
- **Scope**:
  - SQL migrations (`0004+`) + RLS policies for `academic_sessions`, `classes`, `sections`, `subjects`, `teachers`, `students`, `enrollments`, `fee_heads`, `fee_structures`, `discount_rules`, `payments`, `receipts`, `session_archives`.
  - Transactional payment recording (`BEGIN ... COMMIT`, duplicate-payment `idempotency_key`, immutable payment receipts, integer paise math, audit triggers).
  - Connect Student Management (including Edit Student & Student Portal Credentials), Classes/Sections/Subjects, Teachers, Fee Management & Receipts API routes to Neon Postgres.
  - Safe `localStorage` JSON import endpoint mapping exported browser records into Neon under verified `institution_id`.
- **Exit Gate**: Financial acid/idempotency tests, duplicate payment rejection, rollover archive tests, cross-tenant student/fee RLS tests.

### Phase 3 — Attendance, Exams, Report Cards, Timetable & Notices
- **Scope**:
  - SQL migrations + RLS + composite conflict constraints for `attendance`, `exams` (with class, section, subject & max/pass marks scoping), `exam_marks`, `report_cards`, `timetable_periods`, `timetable_entries`, `notices`.
  - Wire Attendance, Examinations (All Subjects & Single Subject matrices), Timetable Conflict Detection, Notices, and Unified Student & Parent Portal to Neon APIs.
- **Exit Gate**: Timetable teacher/room double-booking tests, multi-subject percentage/grade tests, student portal isolation tests.

### Phase 4 — Private Cloudflare R2 Storage & Document Management
- **Scope**:
  - Private R2 bucket (`R2_BUCKET_NAME`) adapter using AWS S3-compatible presigned `PUT` / `GET` URLs (`AWS_ENDPOINT_URL_S3` / Cloudflare R2).
  - Server-side MIME/size validation, `student_documents` metadata table protected by RLS, and school logo/avatar uploads.
- **Exit Gate**: Verify zero public URL exposure; verify signed URLs respect institution membership.

### Phase 5 — Super Admin SaaS Control Plane & Audit Explorer
- **Scope**:
  - Wire Super Admin onboarding, college credential provisioning/reset, subscription plan configuration, manual renewals & SaaS invoice ledger, and demo lead pipeline to Neon with full `audit_logs` tracking.

### Phase 6 — Cloudflare Workers Compatibility, Hardening & Production Cutover
- **Scope**:
  - Evaluate `@opennextjs/cloudflare` + Hyperdrive compatibility (`better-auth`, `pg` / `@neondatabase/serverless`, CPU `< 10 ms` budget).
  - Cutover checklist from `dev` migrations to `production` Neon branch, security penetration verification, and load pagination tuning.
