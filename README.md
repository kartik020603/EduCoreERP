# EduCore ERP — Multi-Tenant Education ERP SaaS Platform
> A commercially viable, enterprise-grade multi-tenant Education ERP SaaS designed for schools, coaching institutes, and computer training academies in India.

---

## 🏛️ Project Overview

**EduCore ERP** is built to serve 100+ educational institutions from a single robust codebase and PostgreSQL database. It features strict tenant isolation, bank-grade financial precision (using integer paise arithmetic), customizable report card generation, conflict-free timetable scheduling, and dedicated mobile-friendly portals for parents and students.

- **Pilot Institution**: **KIMT — Kartike Institute of Management and Technology** (`slug: "kimt"`)
- **Secondary Demo Tenants**: **Delhi Public Collegiate** (`slug: "dpc"`), **Pinnacle IIT & Medical Academy** (`slug: "pinnacle"`)
- **Design System Engine**: **Google Stitch MCP** (`projects/13047035605567962038`, Asset `assets/9870980775502571503`)
- **Primary Tech Stack**: Next.js 15+ App Router, TypeScript, Tailwind CSS, Lucide icons, Supabase PostgreSQL with Row Level Security (RLS).

---

## 🚀 All Implemented Phases & Modules (100% Complete)

| Module | Core Features & Implementation Details |
| :--- | :--- |
| **Phase 0: Architecture & Stitch Designs** | Complete specifications in `/docs`: System Architecture, 40+ table Relational Database Schema, Security Plan, Design System tokens, and Stitch design assets. |
| **Phase 1: Multi-Tenant Foundation** | Central authentication with interactive role switcher for all 7 roles; tenant switching between KIMT, DPC & Pinnacle; Supabase migrations (`20261115_init_schema.sql`) and seed data (`seed.sql`). |
| **Phase 2: Students & Finance MVP** | **Student Lifecycle**: admissions with auto-generated admission numbers, search, filters, profile drawer, CSV export.<br>**Financial Safety**: Zero floating-point arithmetic (all stored as integer paise); partial and full fee collections; UPI, Cash & Cheque payments; immediate unique receipt generation (`RCP-KIMT-XXXX`); printable A4 & compact receipts with `@media print`. |
| **Phase 3: Academic Operations** | **Attendance**: Daily register, present/absent/late toggles, "Mark All Present", turnout statistics.<br>**Examinations & Grading**: Unit tests, half-yearly, and pre-boards; bulk marks entry with validation; auto-calculated CBSE grades (A1, A2, B1, etc.) and Pass/Fail.<br>**Report Card Designer**: Official statement of marks with school header, subject table, rank, percentage, teacher remarks & principal signature; direct browser print.<br>**Timetable Management**: Weekly schedule with automated conflict detection for double-booked teachers and rooms. |
| **Phase 4: Stakeholder Portals** | **Parent Portal**: Multi-child linking (switch between siblings), dues tracking, one-click online payment, receipt downloads, report card access.<br>**Student Portal**: Today's lectures, attendance %, exam admit card, results.<br>**Teacher Portal**: Assigned cohorts, quick attendance marking & marks entry. |
| **Phase 5: SaaS Management** | Super Admin platform control plane; 48 tenants directory; MRR analytics (₹2.84L); student seat capacity gauges; subscription tier distribution; tenant provisioning modal. |
| **Phase 6: Verification & Hardening** | Automated end-to-end test suite (`scripts/verify_erp.js`) passing 100%; clean Next.js production build (`npm run build`). |

---

## 🧪 Running the Application & Automated Tests Locally

### 1. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 2. Run the Production Build
```bash
npm run build
npm start
```

### 3. Run the Automated Verification Suite
```bash
node scripts/verify_erp.js
```
Verifies:
- Integer paise financial deductions and zero floating-point drift.
- CBSE grade and percentage calculations.
- Timetable teacher double-booking and room collision prevention.
- Multi-tenant query isolation.

---

## 🎨 Google Stitch MCP UI Designs (Phase 0 Artifacts)

The visual source of truth is established in Google Stitch and versioned locally in [`docs/stitch_designs/`](file:///e:/websites/school%20erp%20system/docs/stitch_designs):

- **Institution Admin ERP Dashboard (Pilot: KIMT)**:
  - Stitch Screen ID: `0fcc1977d13446efa2cb037cd59367a1`
  - HTML Reference: [`docs/stitch_designs/institution_admin_dashboard.html`](file:///e:/websites/school%20erp%20system/docs/stitch_designs/institution_admin_dashboard.html)
  - Visual Screenshot: [`docs/stitch_designs/institution_admin_dashboard.png`](file:///e:/websites/school%20erp%20system/docs/stitch_designs/institution_admin_dashboard.png)
- **Super Admin Multi-Tenant Platform Dashboard**:
  - Stitch Screen ID: `266c8799685e452aa7f8eaca79f30d37`
  - HTML Reference: [`docs/stitch_designs/super_admin_dashboard.html`](file:///e:/websites/school%20erp%20system/docs/stitch_designs/super_admin_dashboard.html)
  - Visual Screenshot: [`docs/stitch_designs/super_admin_dashboard.png`](file:///e:/websites/school%20erp%20system/docs/stitch_designs/super_admin_dashboard.png)

---

## 🔐 Multi-Tenant Security & Core Business Invariants

- **Tenant Isolation**: Every database table is bound to `institution_id` with active PostgreSQL Row Level Security (RLS) policies.
- **Financial Rigor**: All currency is stored as integer paise (`BIGINT`). Zero floating-point arithmetic. Idempotency keys prevent duplicate payments.
- **Strict Role Separation**: 7 roles (Super Admin, Institution Admin, Principal, Accountant, Teacher, Parent, Student) with server-side validation.
- **Portability**: Ready for Vercel deployment with easy migration to Docker-based Hostinger VPS.
