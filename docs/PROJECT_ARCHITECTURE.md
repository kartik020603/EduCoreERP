# EduCore ERP - Multi-Tenant Education ERP SaaS Platform
## System Architecture & Technical Specifications

---

## 1. Executive Summary & SaaS Vision

**EduCore ERP** is an enterprise-grade, multi-tenant Education ERP Software-as-a-Service (SaaS) platform architected specifically for schools (CBSE, ICSE, UP Board, State Boards), coaching institutes, and computer training academies in India.

The platform is designed from day one to scale seamlessly from the pilot institution (**KIMT — Kartike Institute of Management and Technology**) to **100+ institutions** operating concurrently on a single shared codebase and database while maintaining strict tenant isolation, bank-grade financial integrity, and high performance.

---

## 2. Core Architectural Principles

1. **Shared Database, Shared Process, Strict Tenant Isolation**:
   - Single multi-tenant PostgreSQL database.
   - Every tenant-owned record contains a mandatory `institution_id` foreign key.
   - Defense-in-depth isolation via PostgreSQL Row Level Security (RLS) combined with server-side tenant validation.
2. **Modular Monolith First**:
   - Built as a cohesive, well-modularized Next.js App Router application.
   - Clear domain boundaries (Auth, Students, Finance, Academics, Portals, SaaS Administration) to avoid premature microservice complexity while allowing independent refactoring or extraction if needed.
3. **Zero Floating-Point Financials**:
   - All monetary values are strictly represented and stored as **integer paise** (e.g. ₹500.00 = `50000`) or fixed-precision `NUMERIC(12, 2)`.
   - Immutable financial transaction ledgers, database transactions with serializable/read-committed guarantees, and explicit refunds/reversals.
4. **Design-First UI/UX Fidelity (Google Stitch)**:
   - Visual source of truth established and versioned in Google Stitch.
   - High-density SaaS dashboard design system with Plus Jakarta Sans and Inter typography, accessible contrast, and responsive layout primitives.
5. **Portability & Cloud Independence**:
   - Standard Next.js + PostgreSQL + Supabase primitives.
   - Deployable initially to Vercel + Supabase Managed Cloud, with Docker-compose ready architecture for migration to self-hosted Hostinger VPS / AWS / DigitalOcean.

---

## 3. High-Level System Architecture Diagram

```mermaid
flowchart TD
    subgraph Clients["Clients & Entrypoints"]
        WebAdmin["Institution Admin & Staff (Desktop/Tablet)"]
        SuperAdmin["Super Admin Console (Desktop)"]
        ParentPortal["Parent & Student Portal (Mobile-First)"]
        PublicSchoolWeb["Optional Public School Website (SEO-Optimized)"]
    end

    subgraph Edge["Edge & Routing Layer"]
        CDN["Vercel Edge Network / Cloudflare CDN"]
        SubdomainRouter["Subdomain & Custom Domain Middleware\n(e.g., kimt.educore.in -> tenant context)"]
    end

    subgraph AppServer["Next.js Modular Application Server"]
        Middleware["Tenant & Auth Resolution Middleware"]
        
        subgraph ServerModules["Domain Modules"]
            AuthModule["Auth & RBAC Module"]
            TenantModule["Tenant & Settings Engine"]
            StudentModule["Student Lifecycle & Admissions"]
            FeeModule["Fee & Ledger Transaction Engine"]
            AttendanceModule["Attendance Tracker & Analytics"]
            ExamModule["Exam & Report Card Generator"]
            TimetableModule["Timetable & Conflict Engine"]
            SaaSModule["SaaS Billing & Quotas Module"]
        end

        StorageAdapter["File Storage Adapter (S3 / Supabase Storage)"]
    end

    subgraph DataLayer["Supabase PostgreSQL Data Layer"]
        RLS["PostgreSQL Row Level Security (RLS)"]
        
        subgraph Tables["Multi-Tenant Schemas"]
            CoreTables["institutions, users, memberships, roles"]
            StudentTables["students, parents, enrollments, documents"]
            FinancialTables["fee_structures, payments, receipts, audit_logs"]
            AcademicTables["exams, marks, attendance, timetable"]
            PlatformTables["subscription_plans, institution_subscriptions"]
        end
    end

    WebAdmin --> CDN
    SuperAdmin --> CDN
    ParentPortal --> CDN
    PublicSchoolWeb --> CDN

    CDN --> SubdomainRouter
    SubdomainRouter --> Middleware
    Middleware --> ServerModules

    ServerModules --> RLS
    RLS --> Tables
    ServerModules --> StorageAdapter
```

---

## 4. Multi-Tenant Domain & Request Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User as User (Admin / Parent / Teacher)
    participant Edge as Edge Middleware
    participant Server as Next.js Server Action / API
    participant DB as Supabase PostgreSQL (RLS)

    User->>Edge: Request to https://kimt.educore.in/dashboard
    Edge->>Edge: Extract Subdomain ("kimt")
    Edge->>Server: Forward request with header 'x-tenant-slug: kimt'
    Server->>Server: Validate Supabase JWT session (auth.uid())
    Server->>DB: Query institution_memberships for user_id & tenant_id
    DB-->>Server: Return verified role (e.g., "INSTITUTION_ADMIN")
    Server->>DB: Execute query with RLS context (SET LOCAL app.current_tenant_id)
    DB->>DB: Evaluate RLS: WHERE institution_id = app.current_tenant_id
    DB-->>Server: Return strictly isolated tenant records
    Server-->>User: Render HTML / JSON response
```

---

## 5. Technology Stack Specifications

| Layer | Technology | Justification & Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 15+ (App Router) | Server Components for speed & SEO, Server Actions for transactional mutations, optimized edge middleware. |
| **Language** | TypeScript 5+ | Full end-to-end type safety, compile-time schema validation, strict null checks. |
| **Styling & UI** | Tailwind CSS + shadcn/ui | Modern, component-driven design system with full accessibility (Radix UI primitives). |
| **Icons** | Lucide React | High quality, clean icon set matching modern SaaS standards. |
| **Database** | PostgreSQL 16+ via Supabase | Relational rigor, native JSONB, strong indexing, Row Level Security, transactional ACID safety. |
| **Auth** | Supabase Auth (GoTrue) | JWT-based session tokens, password hashing, multi-tenant membership mapping. |
| **File Storage** | Supabase Storage / S3 | Secure object storage with pre-signed URLs for sensitive documents, receipts, and photos. |
| **Validation** | Zod | Runtime schema validation for all inputs, forms, and API payloads. |
| **Design Engine** | Google Stitch MCP | Visual fidelity, design token generation, screen prototype reference. |
| **PDF Generation** | `@react-pdf/renderer` / Puppeteer | High-precision pixel-perfect A4 report cards and fee receipts. |

---

## 6. Directory Structure

```text
e:/websites/school erp system/
├── docs/                               # Comprehensive project documentation
│   ├── stitch_designs/                 # Stitch-generated HTML screens & PNG previews
│   ├── PROJECT_ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── SECURITY_PLAN.md
│   ├── DESIGN_SYSTEM.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── README.md
├── src/
│   ├── app/                            # Next.js App Router routes
│   │   ├── (auth)/                     # Auth routes (login, forgot-password)
│   │   ├── (platform)/                 # Super Admin platform owner routes
│   │   │   └── platform/
│   │   │       ├── institutions/
│   │   │       ├── subscriptions/
│   │   │       └── audit-logs/
│   │   ├── (institution)/              # Institution-scoped tenant routes
│   │   │   └── [tenantSlug]/
│   │   │       ├── dashboard/
│   │   │       ├── students/
│   │   │       ├── classes/
│   │   │       ├── fees/
│   │   │       ├── receipts/
│   │   │       ├── attendance/
│   │   │       ├── exams/
│   │   │       ├── timetable/
│   │   │       └── settings/
│   │   ├── (portals)/                  # Dedicated stakeholder portals
│   │   │   ├── parent/
│   │   │   ├── student/
│   │   │   └── teacher/
│   │   └── api/                        # Webhooks, export handlers, public endpoints
│   ├── components/                     # Reusable UI component library
│   │   ├── ui/                         # shadcn primitives (Button, Input, Table, etc.)
│   │   ├── layout/                     # AppShell, Sidebar, TopNav, TenantSwitcher
│   │   ├── forms/                      # Validated forms (AdmissionForm, PaymentModal)
│   │   └── reports/                    # Printable templates (Receipt, ReportCard)
│   ├── lib/                            # Core utilities & shared logic
│   │   ├── supabase/                   # Supabase client (browser, server, admin)
│   │   ├── tenant/                     # Tenant resolution & context provider
│   │   ├── finance/                    # Currency formatting, paise conversion, tax math
│   │   ├── permissions/                # RBAC permission checks & guards
│   │   └── utils.ts                    # General helper functions
│   ├── types/                          # TypeScript entity definitions
│   │   ├── database.types.ts           # Generated Supabase DB types
│   │   ├── tenant.types.ts
│   │   └── finance.types.ts
│   └── middleware.ts                   # Subdomain, authentication & tenant guard
├── supabase/
│   ├── migrations/                     # Versioned SQL migration scripts
│   └── seed.sql                        # Development seeds (KIMT pilot data)
├── public/                             # Static assets, logos, favicon
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── next.config.ts
```
