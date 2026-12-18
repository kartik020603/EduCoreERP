# EduCore ERP - Phased Development Roadmap
## SaaS Milestone Plan & Execution Strategy

---

## Roadmap Overview

```mermaid
gantt
    title EduCore ERP SaaS Development Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 0: Architecture
    Architecture & Stitch Designs       :done,    des1, 2026-11-15, 2026-11-16
    section Phase 1: Foundation
    Next.js Setup & Supabase Migration  :active,  des2, 2026-11-16, 2026-11-20
    Auth & Multi-Tenant Routing        :         des3, 2026-11-20, 2026-11-24
    Super Admin & Tenant Onboarding     :         des4, 2026-11-24, 2026-11-28
    section Phase 2: Core MVP
    Student & Parent Lifecycle          :         des5, 2026-11-28, 2026-12-05
    Classes, Batches & Academic Terms   :         des6, 2026-12-05, 2026-12-10
    Fee Engine & Receipt Generation     :         des7, 2026-12-10, 2026-12-20
    section Phase 3: Academics
    Attendance Tracking & Analytics     :         des8, 2026-12-20, 2026-12-27
    Exams, Marks & Report Card Designer :         des9, 2026-12-27, 2027-01-08
    Timetable & Conflict Detection      :         des10, 2027-01-08, 2027-01-16
    section Phase 4: Portals
    Parent, Student & Teacher Portals   :         des11, 2027-01-16, 2027-01-26
    section Phase 5: SaaS Management
    Subscription Billing & Limits       :         des12, 2027-01-26, 2027-02-05
    section Phase 6: Hardening
    Portability, VPS Setup & Audits     :         des13, 2027-02-05, 2027-02-15
```

---

## Detailed Phase Breakdown

### Phase 0: System Architecture & Design Foundation (Status: Complete)
- [x] Workspace inspection and Git repository initialization.
- [x] Stitch MCP discovery and project provisioning (`projects/13047035605567962038`).
- [x] Creation of EduCore Design System tokens (`assets/9870980775502571503`).
- [x] Stitch screen generation & export for **KIMT Institution Admin Dashboard**.
- [x] Stitch screen generation & export for **Super Admin Multi-Tenant Dashboard**.
- [x] Relational database architecture (40+ normalized tables) & ER diagram.
- [x] Multi-tenant security plan & Row Level Security (RLS) specification.
- [x] Comprehensive architectural documentation suite.

---

### Phase 1: SaaS Foundation & Multi-Tenant Infrastructure
**Objectives**: Deploy the base Next.js application, configure Supabase with complete SQL migrations, and establish the subdomain and auth middleware.
- **Key Deliverables**:
  1. Next.js 15+ App Router, Tailwind CSS, TypeScript, and shadcn/ui initial configuration.
  2. Supabase SQL migrations executing all tables, indexes, RLS policies, and triggers.
  3. Seed script provisioning the pilot institution (**KIMT**) and initial super admin credentials.
  4. Next.js middleware extracting `x-tenant-slug` from subdomains (e.g. `kimt.educore.in`) or paths.
  5. Central authentication with role-based routing (Super Admin -> `/platform`, Institution Admin -> `/[slug]/dashboard`, etc.).
  6. Functional shells for Super Admin and Institution Admin using the Stitch visual templates.
- **Verification Gate**:
  - Super admin can log in and view tenant roster.
  - Institution admin from KIMT can log in to `kimt.educore.in` and access the admin shell.
  - Cross-tenant RLS checks confirmed with automated test script.

---

### Phase 2: Core Financial & Student Operations (The Commercial MVP)
**Objectives**: Deliver the critical revenue-generating workflows: student admission, fee collection, and receipt printing.
- **Key Deliverables**:
  1. **Student Module**: Admission form, profile management, document uploads, bulk CSV import/export.
  2. **Academic Structure**: Classes & Sections (Schools) and Courses & Batches (Coaching).
  3. **Fee Engine**: Fee heads, structure assignment, discount rules, installment schedules.
  4. **Payment Processing**: Collection modal (Cash, UPI, Cheque), idempotency guard, balance calculation.
  5. **Receipt Generator**: Professional printable A4 receipt and compact POS slip with QR code.
- **Verification Gate**:
  - Admitting a student automatically generates correct fee installments.
  - Recording partial or full payments updates balances in a single ACID transaction.
  - Receipt PDF download and print verified against physical printer specs.

---

### Phase 3: Academic Management Modules
**Objectives**: Equip teachers and academic administrators with daily attendance, examination grading, report cards, and timetable tools.
- **Key Deliverables**:
  1. **Attendance Tracker**: Class-wise daily register, Present/Absent/Late markers, monthly % summaries.
  2. **Examinations & Marks**: Exam creation, subject schedules, bulk marks entry sheet with auto-grade calculation.
  3. **Report Card Generator**: Configurable report card designer supporting CBSE & State Board formats, print & bulk PDF download.
  4. **Timetable Engine**: Weekly timetable grid, period configuration, and automated conflict detection (teacher/room double-booking).
- **Verification Gate**:
  - Timetable conflict detection successfully blocks overlapping teacher assignments.
  - Bulk marks entry generates accurate percentages, grades, and printable report cards for an entire section.

---

### Phase 4: Mobile-First Portals (Parents, Students & Teachers)
**Objectives**: Provide simplified, high-speed mobile interfaces for parents and students.
- **Key Deliverables**:
  1. Parent Portal with multiple children linking, fee dues viewing, payment history, and receipt downloads.
  2. Student Portal with timetable, homework, attendance records, and exam results.
  3. Teacher Portal for attendance marking, marks entry, and daily schedule.
- **Verification Gate**:
  - Parents can seamlessly switch between multiple siblings in the same school.
  - Mobile responsiveness verified across phone viewports.

---

### Phase 5: SaaS Subscription Engine & Platform Administration
**Objectives**: Monetize the platform and manage 100+ tenant institutions.
- **Key Deliverables**:
  1. Subscription plan tiers (Starter ₹499/mo, Standard ₹999/mo, Pro ₹1,999/mo, Enterprise).
  2. Tenant quota enforcement (student seat caps, storage limits, disabled module gates).
  3. Super Admin manual subscription activation, invoice generation, and MRR analytics.
  4. Tenant audit logs and support ticket center.
- **Verification Gate**:
  - Institutions exceeding licensed student caps are cleanly restricted with upgrade prompts.

---

### Phase 6: Enterprise Hardening & VPS Portability
**Objectives**: Prepare for high-concurrency production deployments and ensure VPS portability.
- **Key Deliverables**:
  1. Automated E2E test suite (Playwright) covering multi-tenant isolation and payment flows.
  2. Production Dockerfile and `docker-compose.yml` for self-hosted VPS (Hostinger / Ubuntu) deployment.
  3. Optional public school website template connected to tenant backend.
  4. Security audit checklist and performance profiling.
