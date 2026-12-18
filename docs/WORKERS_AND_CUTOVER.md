# EduCore ERP — Phase 6 Workers Compatibility, Hardening & Cutover Guide

## 1. Hosting & Cloudflare Workers Evaluation

| Target | Suitability | Key Considerations |
| :--- | :--- | :--- |
| **Vercel / Node.js 22 / Docker VPS** *(Recommended Initial Pilot & Production)* | **Immediate Ready** | Full Node.js `pg` connection pooling (`DATABASE_APP_URL`), native `better-auth` `scrypt` password hashing, and zero 10 ms CPU ceiling. Portable via [Dockerfile](file:///e:/websites/school%20erp%20system/Dockerfile). |
| **Cloudflare Workers** *(Free vs Paid)* | **Evaluated with Constraint** | `wrangler.jsonc` is prepared with `compatibility_date: "2026-12-18"`, `nodejs_compat`, and observability (`enabled: true`, `traces: true`). **Critical constraint:** Cloudflare Workers Free enforces a **10 ms CPU limit** per request; Better Auth `scrypt` key derivation during sign-in/credential reset typically exceeds 10 ms CPU on Free Workers. Before deploying to Cloudflare Workers, either (a) migrate to `@cloudflare/vite-plugin` / `vinext` + Workers Paid plan (`30s` CPU limit) and swap `pg` for `@neondatabase/serverless` / Cloudflare Hyperdrive, or (b) run on Vercel / Docker VPS initially. |

---

## 2. Free-Tier Architecture & Resource Budgets

- **Neon PostgreSQL**: 1 GB storage per project, 100 CU-hours/month. Mitigated with targeted composite indexes on `(institution_id, session_name, ...)`, server-side pagination (`LIMIT`/`OFFSET` on `/api/erp/students`), and Neon `-pooler` connections with transaction-local `SET LOCAL`.
- **Cloudflare R2**: 10 GB-month free storage, zero egress fees, strict 10 MB upload cap in `student_documents`, short-lived (300 s) AWS SigV4 signed `PUT`/`GET` URLs via `src/lib/storage/r2.ts`.
- **Cloudflare Workers**: 100,000 requests/day & 10 ms CPU/request (Free tier).
- **Capacity Notice**: These free-tier quotas fit pilot institutions (`KIMT`) and early onboarding; sustained multi-school concurrency requires upgrading Neon compute/storage and Node/Workers CPU tiers.

---

## 3. Production Database Cutover Checklist

1. **Switch Neon branch config strictly for production deploy** (never run `db:seed:dev`, `db:seed:phase2`, or `db:seed:phase3` on `production`):
   - Set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `EDUCORE_APP_DB_PASSWORD`, and `DATABASE_APP_URL` pointing to Neon `production`.
   - Set a high-entropy `BETTER_AUTH_SECRET` (`>= 32` chars) and production `BETTER_AUTH_URL` (`https://erp.yourdomain.in`).
2. **Apply Versioned SQL Migrations (`0001`–`0008`)**:
   - Run `npm run db:migrate` against `production` and verify `educore_app` reports `rolbypassrls: false, rolsuper: false`.
3. **Provision Cloudflare R2 Bucket**:
   - Create a private bucket (no public access / no `r2.dev` domain).
   - Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` in hosting secrets.
   - Configure bucket CORS to allow `PUT` from your production origin for direct browser presigned uploads.
4. **Bootstrap Super Admin & First Pilot Institution (`KIMT`)**:
   - Insert initial `roles`, `permissions`, `role_permissions`, and `subscription_plans` (via seed or dedicated production bootstrap), create the Super Admin account with a strong `scrypt` password hash, and onboard pilot institutions via the Super Admin Console.
