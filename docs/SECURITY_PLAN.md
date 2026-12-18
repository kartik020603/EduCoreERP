# EduCore ERP - Multi-Tenant Security & Tenant Isolation Plan
## Enterprise Security Specifications, RLS Architecture & Threat Model

---

## 1. Core Threat Model & Defense-In-Depth

In a multi-tenant SaaS serving 100+ institutions, data isolation is the single most critical security guarantee. A data leak between institutions is fatal to trust and compliance.

EduCore ERP enforces **Defense-in-Depth** across 4 distinct security rings:

```mermaid
flowchart TD
    subgraph Ring1["Ring 1: Network & Edge Firewall"]
        TLS["TLS 1.3 Encryption in Transit"]
        RateLimit["Rate Limiting & DDoS Shield"]
        SubdomainValidation["Subdomain Whitelist & Verification"]
    end

    subgraph Ring2["Ring 2: Application Middleware & JWT"]
        JWT["Cryptographic Supabase JWT Validation"]
        TenantExtraction["Tenant Context Binding (x-tenant-slug)"]
        RBACGuard["Role & Permission Middleware Guard"]
    end

    subgraph Ring3["Ring 3: Server Action & Service Layer"]
        Zod["Strict Zod Input Validation & Sanitization"]
        ExplicitTenantScoping["WHERE institution_id = verified_session_tenant_id"]
        Idempotency["Payment Idempotency Key Validation"]
    end

    subgraph Ring4["Ring 4: PostgreSQL Row Level Security (RLS)"]
        RLSContext["SET LOCAL app.current_tenant_id"]
        RLSPolicies["Postgres Kernel Enforcement: Tenant Records Isolated"]
        NoBypass["Service Role Key Strictly Prohibited on Client"]
    end

    Ring1 --> Ring2
    Ring2 --> Ring3
    Ring3 --> Ring4
```

---

## 2. PostgreSQL Row Level Security (RLS) Implementation

Every table holding tenant data has RLS enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). The PostgreSQL kernel enforces policies even if application code inadvertently omits an `institution_id` filter.

### 2.1 Tenant Context Helper Functions

```sql
-- Returns true if the authenticated user is a platform Super Admin
CREATE OR REPLACE FUNCTION auth.is_super_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid() AND is_super_admin = TRUE AND is_active = TRUE
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Returns all institution IDs the authenticated user is an active member of
CREATE OR REPLACE FUNCTION auth.user_institution_ids()
RETURNS TABLE(institution_id UUID) AS $$
BEGIN
    RETURN QUERY
    SELECT m.institution_id 
    FROM public.institution_memberships m
    WHERE m.user_id = auth.uid() AND m.is_active = TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Verifies if the authenticated user is a member of a specific institution
CREATE OR REPLACE FUNCTION auth.has_institution_access(target_institution_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    IF auth.is_super_admin() THEN
        RETURN TRUE;
    END IF;
    
    RETURN EXISTS (
        SELECT 1 FROM public.institution_memberships
        WHERE user_id = auth.uid() 
          AND institution_id = target_institution_id 
          AND is_active = TRUE
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;
```

---

### 2.2 Table Policies Matrix

For all tenant tables (`students`, `payments`, `attendance`, `marks`, `fee_structures`, `classes`, etc.), standard RLS policies are applied:

```sql
-- Example for Students table:
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

-- 1. SELECT: Users can only view students of institutions they belong to
CREATE POLICY tenant_isolation_students_select ON students
    FOR SELECT
    USING (auth.has_institution_access(institution_id));

-- 2. INSERT: Users can only insert records belonging to their verified institution
CREATE POLICY tenant_isolation_students_insert ON students
    FOR INSERT
    WITH CHECK (auth.has_institution_access(institution_id));

-- 3. UPDATE: Users can only update records in their verified institution
CREATE POLICY tenant_isolation_students_update ON students
    FOR UPDATE
    USING (auth.has_institution_access(institution_id))
    WITH CHECK (auth.has_institution_access(institution_id));

-- 4. DELETE: Hard deletes restricted to Institution Admins within the tenant
CREATE POLICY tenant_isolation_students_delete ON students
    FOR DELETE
    USING (
        auth.is_super_admin() OR 
        EXISTS (
            SELECT 1 FROM public.institution_memberships m
            JOIN public.roles r ON m.role_id = r.id
            WHERE m.user_id = auth.uid() 
              AND m.institution_id = students.institution_id 
              AND r.name IN ('INSTITUTION_ADMIN', 'SUPER_ADMIN')
              AND m.is_active = TRUE
        )
    );
```

---

## 3. Role-Based Access Control (RBAC) Matrix

| Module / Resource | Super Admin | Institution Admin | Principal / Academic | Accountant | Teacher | Parent | Student |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **All Institutions Directory** | Full | None | None | None | None | None | None |
| **Platform Revenue & MRR** | Full | None | None | None | None | None | None |
| **Institution Settings** | Full | Full | Read-Only | None | None | None | None |
| **Student Profiles** | Audit | Full | Full | Read-Only | Assigned Cohort | Linked Children | Own Profile |
| **Fee Collection & Receipts** | Audit | Full | Read-Only | Full | None | Linked Children (Pay/View) | Own Dues (View) |
| **Attendance Entry** | Audit | Full | Full | None | Assigned Cohort | Linked Children (View) | Own (View) |
| **Marks Entry & Exam Grading** | Audit | Full | Full | None | Assigned Subjects | Linked Children (View) | Own (View) |
| **Timetable Configuration** | Audit | Full | Full | None | View Schedule | View Schedule | View Schedule |
| **Audit Logs** | Global | Tenant-scoped | None | None | None | None | None |

---

## 4. Specific Attack Vectors & Mitigations

### Vector 1: Client-Side Tenant ID Tampering
- **Attack**: A malicious user from Institution A intercepts an API request and substitutes `"institution_id": "INSTITUTION_B_UUID"`.
- **Mitigation**:
  1. The API route/server action extracts the tenant ID from the verified server-side session or subdomain lookup, **never** trusting the client payload.
  2. RLS policy `WITH CHECK (auth.has_institution_access(institution_id))` blocks the write at the PostgreSQL level.
  3. An audit log trigger flags suspicious cross-tenant attempts.

### Vector 2: Financial Concurrency & Duplicate Payment Requests
- **Attack**: A user double-clicks "Collect Payment" or a network glitch retries the HTTP request, creating two identical receipts and deducting balance twice.
- **Mitigation**:
  1. Mandatory **Idempotency Key** generated by the client per payment dialog submission.
  2. Database constraint `UNIQUE (institution_id, idempotency_key)`.
  3. Database transaction wrapper with `SERIALIZABLE` or `FOR UPDATE` row lock on `student_fee_assignments`.

### Vector 3: Private Document & Student PII Leaks
- **Attack**: An unauthorized user guesses the URL of a student transfer certificate or fee receipt PDF.
- **Mitigation**:
  1. Supabase Storage buckets configured as **Private** (no public bucket access).
  2. Access granted exclusively through time-limited pre-signed URLs (valid for 15 minutes) generated server-side after verifying parent/student/admin authorization.
