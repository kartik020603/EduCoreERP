# EduCore ERP - Multi-Tenant Database Architecture
## Complete Relational Schema & Data Integrity Specifications

---

## 1. Relational Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    institutions ||--o{ institution_settings : has
    institutions ||--o{ institution_memberships : employs
    institutions ||--o{ academic_sessions : defines
    institutions ||--o{ classes : organizes
    institutions ||--o{ courses : offers
    institutions ||--o{ students : enrolls
    institutions ||--o{ fee_heads : establishes
    institutions ||--o{ fee_structures : configures
    institutions ||--o{ payments : collects
    institutions ||--o{ exams : conducts
    institutions ||--o{ timetable : schedules
    institutions ||--o{ announcements : publishes

    users ||--o{ institution_memberships : belongs_to
    roles ||--o{ institution_memberships : grants
    roles ||--o{ role_permissions : has
    permissions ||--o{ role_permissions : assigns

    classes ||--o{ sections : contains
    courses ||--o{ batches : divides

    students ||--o{ enrollments : registers
    academic_sessions ||--o{ enrollments : binds
    sections ||--o{ enrollments : groups
    batches ||--o{ enrollments : groups

    students ||--o{ parent_students : links
    parents ||--o{ parent_students : cares_for
    users ||--o| parents : authenticates
    users ||--o| students : authenticates
    users ||--o| teachers : authenticates

    fee_structures ||--o{ fee_structure_items : includes
    fee_heads ||--o{ fee_structure_items : categorizes
    students ||--o{ student_fee_assignments : assigned
    fee_structures ||--o{ student_fee_assignments : applies
    student_fee_assignments ||--o{ fee_installments : schedules
    payments ||--o{ payment_allocations : distributes
    fee_installments ||--o{ payment_allocations : pays
    payments ||--o{ receipts : generates

    exams ||--o{ exam_subjects : tests
    students ||--o{ marks : scores
    exam_subjects ||--o{ marks : receives
    students ||--o{ report_cards : produces
    exams ||--o{ report_cards : generates

    students ||--o{ attendance : records
    teachers ||--o{ staff_attendance : logs

    timetable ||--o{ timetable_entries : contains
    teachers ||--o{ timetable_entries : instructs
    classes ||--o{ timetable_entries : attends

    subscription_plans ||--o{ institution_subscriptions : licenses
    institutions ||--o{ institution_subscriptions : pays_for
```

---

## 2. Core Schemas & Entity Definitions

### 2.1 Multi-Tenant Platform & Identity Foundation

#### 1. `institutions`
Central tenant record for each school or institute.
```sql
CREATE TABLE institutions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(63) NOT NULL UNIQUE, -- used for subdomains: kimt.educore.in
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    institution_type VARCHAR(50) NOT NULL CHECK (institution_type IN ('SCHOOL', 'COACHING', 'COMPUTER_INSTITUTE', 'COLLEGE')),
    affiliation_board VARCHAR(100), -- CBSE, ICSE, UP_BOARD, STATE_BOARD, NONE
    registration_number VARCHAR(100),
    contact_email VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(20) NOT NULL,
    website VARCHAR(255),
    logo_url TEXT,
    favicon_url TEXT,
    address_line1 VARCHAR(255) NOT NULL,
    address_line2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    country VARCHAR(100) NOT NULL DEFAULT 'India',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_institutions_slug ON institutions(slug);
CREATE INDEX idx_institutions_active ON institutions(is_active);
```

#### 2. `institution_settings`
Configuration key-values and branding preferences per tenant.
```sql
CREATE TABLE institution_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    currency_symbol VARCHAR(5) NOT NULL DEFAULT '₹',
    receipt_prefix VARCHAR(10) NOT NULL DEFAULT 'RCP',
    receipt_next_number INT NOT NULL DEFAULT 1001,
    admission_number_prefix VARCHAR(10) NOT NULL DEFAULT 'ADM',
    admission_next_number INT NOT NULL DEFAULT 1001,
    primary_color VARCHAR(20) DEFAULT '#1e40af',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    working_days JSONB NOT NULL DEFAULT '["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"]'::JSONB,
    features_enabled JSONB NOT NULL DEFAULT '{"attendance": true, "fees": true, "exams": true, "timetable": true, "homework": true}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_institution_settings UNIQUE (institution_id)
);
```

#### 3. `users`
Global auth users mirroring Supabase `auth.users`.
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY, -- matches auth.users.id
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(20),
    full_name VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_email ON users(email);
```

#### 4. `roles` & `permissions`
RBAC foundation with tenant-scoped permissions.
```sql
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(100) NOT NULL UNIQUE, -- e.g. 'students.create', 'fees.collect'
    module VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE, -- NULL for system roles
    name VARCHAR(50) NOT NULL, -- SUPER_ADMIN, INSTITUTION_ADMIN, PRINCIPAL, ACCOUNTANT, TEACHER, PARENT, STUDENT
    is_system_role BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_role_per_tenant UNIQUE (institution_id, name)
);

CREATE TABLE role_permissions (
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE institution_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_tenant_membership UNIQUE (institution_id, user_id)
);
CREATE INDEX idx_memberships_tenant_user ON institution_memberships(institution_id, user_id);
```

---

### 2.2 Academic Organization & Student Management

#### 5. `academic_sessions`
Defines operational school years (e.g., 2026-2027) or coaching terms.
```sql
CREATE TABLE academic_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- e.g., '2026-2027'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_session_name UNIQUE (institution_id, name)
);
CREATE INDEX idx_sessions_tenant ON academic_sessions(institution_id, is_current);
```

#### 6. `classes` & `sections` (Schools) / `courses` & `batches` (Coaching)
Unified structure supporting both formal K-12 and modular coaching models.
```sql
CREATE TABLE classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- 'Class 10', 'Class 12'
    display_order INT NOT NULL DEFAULT 1,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_class_tenant UNIQUE (institution_id, name)
);

CREATE TABLE sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    name VARCHAR(20) NOT NULL, -- 'A', 'B', 'Science'
    room_number VARCHAR(50),
    capacity INT NOT NULL DEFAULT 40,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_section_class UNIQUE (class_id, name)
);

CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- 'DCA Computer Course', 'IIT-JEE Physics'
    code VARCHAR(50),
    duration_months INT NOT NULL DEFAULT 12,
    base_fee_paise BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_course_tenant UNIQUE (institution_id, name)
);

CREATE TABLE batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- 'Morning Batch A', 'Evening Batch 2'
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    capacity INT NOT NULL DEFAULT 30,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### 7. `students`, `parents`, and `enrollments`
```sql
CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    admission_number VARCHAR(50) NOT NULL,
    roll_number VARCHAR(50),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    gender VARCHAR(20) NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
    dob DATE NOT NULL,
    blood_group VARCHAR(10),
    religion VARCHAR(50),
    category VARCHAR(50), -- General, OBC, SC, ST
    aadhaar_number VARCHAR(20),
    admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    photo_url TEXT,
    emergency_contact_phone VARCHAR(20) NOT NULL,
    address_line1 VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'ALUMNI', 'TRANSFERRED', 'SUSPENDED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_admission_number UNIQUE (institution_id, admission_number)
);
CREATE INDEX idx_students_tenant ON students(institution_id, status);
CREATE INDEX idx_students_admission ON students(institution_id, admission_number);

CREATE TABLE parents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    father_name VARCHAR(100) NOT NULL,
    father_phone VARCHAR(20) NOT NULL,
    father_occupation VARCHAR(100),
    mother_name VARCHAR(100),
    mother_phone VARCHAR(20),
    mother_occupation VARCHAR(100),
    guardian_email VARCHAR(255),
    annual_income_paise BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE parent_students (
    parent_id UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    relation VARCHAR(50) NOT NULL DEFAULT 'FATHER',
    is_primary_contact BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (parent_id, student_id)
);

CREATE TABLE enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
    class_id UUID REFERENCES classes(id) ON DELETE RESTRICT,
    section_id UUID REFERENCES sections(id) ON DELETE RESTRICT,
    batch_id UUID REFERENCES batches(id) ON DELETE RESTRICT,
    enrolled_at DATE NOT NULL DEFAULT CURRENT_DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_enrollment_session UNIQUE (student_id, academic_session_id)
);
CREATE INDEX idx_enrollments_lookup ON enrollments(institution_id, academic_session_id, class_id, section_id);
```

---

### 2.3 Financial System & Payment Engine (Paise-Precision)

All monetary figures are stored in **integer paise** (₹1.00 = 100 paise) to eliminate any precision or rounding drift.

```sql
CREATE TABLE fee_heads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- 'Tuition Fee', 'Admission Fee', 'Lab Fee', 'Transport'
    code VARCHAR(50),
    is_recurring BOOLEAN NOT NULL DEFAULT TRUE,
    frequency VARCHAR(30) NOT NULL DEFAULT 'MONTHLY' CHECK (frequency IN ('ONE_TIME', 'MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUAL')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_fee_head UNIQUE (institution_id, name)
);

CREATE TABLE fee_structures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL, -- e.g. 'Class 10 General Fee Structure 2026-27'
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    total_amount_paise BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE fee_structure_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fee_structure_id UUID NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
    fee_head_id UUID NOT NULL REFERENCES fee_heads(id) ON DELETE RESTRICT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    due_month INT CHECK (due_month BETWEEN 1 AND 12)
);

CREATE TABLE student_fee_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
    fee_structure_id UUID NOT NULL REFERENCES fee_structures(id) ON DELETE RESTRICT,
    discount_paise BIGINT NOT NULL DEFAULT 0,
    discount_reason VARCHAR(255),
    net_payable_paise BIGINT NOT NULL,
    paid_amount_paise BIGINT NOT NULL DEFAULT 0,
    remaining_balance_paise BIGINT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_fee_assignment UNIQUE (student_id, academic_session_id)
);
CREATE INDEX idx_student_fee_lookup ON student_fee_assignments(institution_id, status);

CREATE TABLE fee_installments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    assignment_id UUID NOT NULL REFERENCES student_fee_assignments(id) ON DELETE CASCADE,
    installment_number INT NOT NULL,
    title VARCHAR(100) NOT NULL, -- 'April 2026 Tuition', 'Quarter 1'
    due_date DATE NOT NULL,
    amount_paise BIGINT NOT NULL,
    paid_paise BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID', 'PARTIAL', 'PAID', 'OVERDUE'))
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
    collected_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'GATEWAY')),
    transaction_reference VARCHAR(100), -- UPI Ref No, UTR, Cheque No
    bank_name VARCHAR(100),
    cheque_date DATE,
    receipt_number VARCHAR(50) NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'PENDING', 'FAILED', 'REVERSED')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_receipt UNIQUE (institution_id, receipt_number),
    CONSTRAINT uq_payment_idempotency UNIQUE (institution_id, idempotency_key)
);
CREATE INDEX idx_payments_tenant_date ON payments(institution_id, created_at);

CREATE TABLE payment_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    installment_id UUID NOT NULL REFERENCES fee_installments(id) ON DELETE RESTRICT,
    allocated_paise BIGINT NOT NULL CHECK (allocated_paise > 0)
);

CREATE TABLE receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    receipt_number VARCHAR(50) NOT NULL,
    html_snapshot TEXT,
    pdf_storage_path TEXT,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_receipt_number UNIQUE (institution_id, receipt_number)
);

CREATE TABLE reversals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    reversed_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    reversed_amount_paise BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

### 2.4 Academic Systems: Attendance, Examinations, Report Cards & Timetable

```sql
CREATE TABLE attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'EXCUSED')),
    recorded_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    remarks VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_daily_attendance UNIQUE (student_id, date)
);
CREATE INDEX idx_attendance_lookup ON attendance(institution_id, date, status);

CREATE TABLE grading_systems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- 'CBSE Standard 10-Point', 'Percentage Scale'
    grades JSONB NOT NULL, -- [{"grade":"A1","min_percent":91,"max_percent":100,"grade_point":10}]
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL, -- 'Unit Test 1', 'Half Yearly Examination 2026'
    exam_type VARCHAR(50) NOT NULL CHECK (exam_type IN ('UNIT_TEST', 'MONTHLY_TEST', 'HALF_YEARLY', 'ANNUAL', 'PRE_BOARD')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    grading_system_id UUID REFERENCES grading_systems(id) ON DELETE SET NULL,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- 'Mathematics', 'Computer Architecture'
    code VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_subject_tenant UNIQUE (institution_id, name)
);

CREATE TABLE exam_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
    exam_date DATE,
    start_time TIME,
    duration_minutes INT DEFAULT 180,
    max_marks NUMERIC(5, 2) NOT NULL,
    pass_marks NUMERIC(5, 2) NOT NULL,
    CONSTRAINT uq_exam_subject UNIQUE (exam_id, class_id, subject_id)
);

CREATE TABLE marks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    exam_subject_id UUID NOT NULL REFERENCES exam_subjects(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    marks_obtained NUMERIC(5, 2),
    is_absent BOOLEAN NOT NULL DEFAULT FALSE,
    remarks VARCHAR(255),
    entered_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_marks_entry UNIQUE (exam_subject_id, student_id)
);

CREATE TABLE report_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    total_max_marks NUMERIC(6, 2) NOT NULL,
    total_obtained_marks NUMERIC(6, 2) NOT NULL,
    percentage NUMERIC(5, 2) NOT NULL,
    overall_grade VARCHAR(10),
    rank INT,
    attendance_percentage NUMERIC(5, 2),
    teacher_remarks TEXT,
    principal_remarks TEXT,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    pdf_storage_path TEXT,
    CONSTRAINT uq_student_exam_report UNIQUE (exam_id, student_id)
);

CREATE TABLE timetable (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    academic_session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    section_id UUID REFERENCES sections(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE timetable_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timetable_id UUID NOT NULL REFERENCES timetable(id) ON DELETE CASCADE,
    day_of_week VARCHAR(15) NOT NULL CHECK (day_of_week IN ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY')),
    period_number INT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    subject_id UUID REFERENCES subjects(id) ON DELETE RESTRICT,
    teacher_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
    room_number VARCHAR(50),
    is_break BOOLEAN NOT NULL DEFAULT FALSE
);
-- Unique index to prevent teacher conflict (same teacher cannot be in 2 classes at same day & period)
CREATE UNIQUE INDEX uq_teacher_conflict ON timetable_entries(teacher_user_id, day_of_week, period_number) WHERE teacher_user_id IS NOT NULL;
-- Unique index to prevent room conflict
CREATE UNIQUE INDEX uq_room_conflict ON timetable_entries(room_number, day_of_week, period_number) WHERE room_number IS NOT NULL;
```

---

### 2.5 SaaS Subscription & Audit Architecture

```sql
CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE, -- 'Starter', 'Standard', 'Professional', 'Enterprise'
    price_monthly_paise BIGINT NOT NULL,
    price_annual_paise BIGINT NOT NULL,
    student_limit INT NOT NULL,
    staff_limit INT NOT NULL,
    storage_mb INT NOT NULL DEFAULT 5000,
    features JSONB NOT NULL DEFAULT '{"attendance": true, "fees": true, "exams": true, "report_cards": true, "timetable": true, "sms_alerts": false}'::JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE institution_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
    billing_cycle VARCHAR(20) NOT NULL DEFAULT 'MONTHLY' CHECK (billing_cycle IN ('MONTHLY', 'ANNUAL')),
    current_period_start DATE NOT NULL,
    current_period_end DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED')),
    trial_ends_at DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL, -- 'PAYMENT_COLLECTED', 'MARKS_UPDATED', 'STUDENT_ADMITTED'
    entity_name VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs ON audit_logs(institution_id, created_at DESC);
```
