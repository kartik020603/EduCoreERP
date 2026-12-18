-- EduCore ERP Migration 0004: Phase 2 Core Academic Structure, Students, Fee Ledger & Receipts
-- Zero floating-point money: all currency fields use integer paise (BIGINT).
-- Multi-tenant safety: all child relationships use composite foreign keys referencing (institution_id, id).

-- 1. Academic / Financial Sessions per Institution
CREATE TABLE IF NOT EXISTS academic_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    closed_at DATE,
    archived_students_count INT NOT NULL DEFAULT 0,
    archived_collection_paise BIGINT NOT NULL DEFAULT 0 CHECK (archived_collection_paise >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_academic_session_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_academic_session_name UNIQUE (institution_id, session_name)
);

CREATE INDEX IF NOT EXISTS idx_academic_sessions_tenant ON academic_sessions(institution_id, is_current);

-- 2. Teachers & Faculty
CREATE TABLE IF NOT EXISTS teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    employee_id VARCHAR(60) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    gender VARCHAR(15) NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
    designation VARCHAR(120) NOT NULL,
    department VARCHAR(120) NOT NULL,
    qualification VARCHAR(150) NOT NULL DEFAULT '',
    joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
    assigned_subjects JSONB NOT NULL DEFAULT '[]'::JSONB,
    assigned_classes JSONB NOT NULL DEFAULT '[]'::JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ON_LEAVE', 'RESIGNED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_teacher_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_teacher_emp_session UNIQUE (institution_id, session_name, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_teachers_tenant_session ON teachers(institution_id, session_name);

-- 3. Classes / Courses & Sections / Batches
CREATE TABLE IF NOT EXISTS classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    name VARCHAR(120) NOT NULL,
    subjects JSONB NOT NULL DEFAULT '[]'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_class_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_class_session_name UNIQUE (institution_id, session_name, name)
);

CREATE INDEX IF NOT EXISTS idx_classes_tenant_session ON classes(institution_id, session_name);

CREATE TABLE IF NOT EXISTS sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    class_id UUID NOT NULL,
    name VARCHAR(80) NOT NULL,
    room_number VARCHAR(60) NOT NULL DEFAULT 'Room 101',
    capacity INT NOT NULL DEFAULT 40 CHECK (capacity > 0),
    class_teacher_id UUID NULL,
    class_teacher_name VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_section_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_section_in_class UNIQUE (class_id, name),
    CONSTRAINT fk_section_tenant_class FOREIGN KEY (institution_id, class_id)
        REFERENCES classes(institution_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_section_tenant_teacher FOREIGN KEY (institution_id, class_teacher_id)
        REFERENCES teachers(institution_id, id) ON DELETE SET NULL (class_teacher_id)
);

CREATE INDEX IF NOT EXISTS idx_sections_tenant_class ON sections(institution_id, class_id);

-- 4. Subjects
CREATE TABLE IF NOT EXISTS subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    name VARCHAR(150) NOT NULL,
    code VARCHAR(60) NOT NULL,
    subject_type VARCHAR(20) NOT NULL DEFAULT 'THEORY' CHECK (subject_type IN ('THEORY', 'PRACTICAL', 'ELECTIVE')),
    classes JSONB NOT NULL DEFAULT '[]'::JSONB,
    assigned_teacher_id UUID NULL,
    assigned_teacher_name VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_subject_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT fk_subject_tenant_teacher FOREIGN KEY (institution_id, assigned_teacher_id)
        REFERENCES teachers(institution_id, id) ON DELETE SET NULL (assigned_teacher_id)
);

CREATE INDEX IF NOT EXISTS idx_subjects_tenant_session ON subjects(institution_id, session_name);

-- 5. Fee Heads, Fee Structures & Discount Rules
CREATE TABLE IF NOT EXISTS fee_heads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    name VARCHAR(150) NOT NULL,
    frequency VARCHAR(30) NOT NULL CHECK (frequency IN ('One-Time', 'Monthly', 'Quarterly', 'Half-Yearly', 'Annual')),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_fee_head_tenant_id UNIQUE (institution_id, id)
);

CREATE INDEX IF NOT EXISTS idx_fee_heads_tenant_session ON fee_heads(institution_id, session_name);

CREATE TABLE IF NOT EXISTS fee_structures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    class_id UUID NULL,
    name VARCHAR(150) NOT NULL,
    total_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
    items JSONB NOT NULL DEFAULT '[]'::JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_fee_structure_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT fk_fee_structure_tenant_class FOREIGN KEY (institution_id, class_id)
        REFERENCES classes(institution_id, id) ON DELETE SET NULL (class_id)
);

CREATE INDEX IF NOT EXISTS idx_fee_structures_tenant_session ON fee_structures(institution_id, session_name);

CREATE TABLE IF NOT EXISTS discount_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    name VARCHAR(150) NOT NULL,
    code VARCHAR(60) NOT NULL,
    discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('PERCENTAGE', 'FIXED_AMOUNT')),
    value INT NOT NULL CHECK (value >= 0),
    description TEXT NOT NULL DEFAULT '',
    applicable_to VARCHAR(30) NOT NULL DEFAULT 'ALL' CHECK (applicable_to IN ('ALL', 'TUITION_FEE', 'ADMISSION_FEE')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_discount_rule_tenant_id UNIQUE (institution_id, id)
);

CREATE INDEX IF NOT EXISTS idx_discount_rules_tenant_session ON discount_rules(institution_id, session_name);

-- 6. Students & Session Enrollments
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    admission_number VARCHAR(60) NOT NULL,
    roll_number VARCHAR(60) NOT NULL,
    first_name VARCHAR(120) NOT NULL,
    last_name VARCHAR(120) NOT NULL DEFAULT '',
    gender VARCHAR(15) NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
    dob DATE,
    blood_group VARCHAR(15),
    category VARCHAR(40),
    admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    class_id UUID NULL,
    section_id UUID NULL,
    class_name VARCHAR(120) NOT NULL,
    section_name VARCHAR(80) NOT NULL DEFAULT 'Section A',
    parent_name VARCHAR(255) NOT NULL,
    parent_phone VARCHAR(30) NOT NULL,
    parent_email VARCHAR(255),
    emergency_phone VARCHAR(30) NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'TRANSFERRED', 'ALUMNI')),
    discount_rule_id UUID NULL,
    total_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_fee_paise >= 0),
    discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
    paid_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (paid_fee_paise >= 0),
    balance_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (balance_fee_paise >= 0),
    attendance_percent NUMERIC(5, 2) NOT NULL DEFAULT 100.00 CHECK (attendance_percent >= 0 AND attendance_percent <= 100),
    portal_login_id VARCHAR(80),
    portal_user_id TEXT NULL REFERENCES "user"(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_student_admission_session UNIQUE (institution_id, session_name, admission_number),
    CONSTRAINT fk_student_tenant_class FOREIGN KEY (institution_id, class_id)
        REFERENCES classes(institution_id, id) ON DELETE SET NULL (class_id),
    CONSTRAINT fk_student_tenant_section FOREIGN KEY (institution_id, section_id)
        REFERENCES sections(institution_id, id) ON DELETE SET NULL (section_id),
    CONSTRAINT fk_student_tenant_discount FOREIGN KEY (institution_id, discount_rule_id)
        REFERENCES discount_rules(institution_id, id) ON DELETE SET NULL (discount_rule_id)
);

CREATE INDEX IF NOT EXISTS idx_students_tenant_session ON students(institution_id, session_name, status);
CREATE INDEX IF NOT EXISTS idx_students_tenant_class ON students(institution_id, session_name, class_name, section_name);
CREATE INDEX IF NOT EXISTS idx_students_portal_login ON students(institution_id, LOWER(portal_login_id));

CREATE TABLE IF NOT EXISTS enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    student_id UUID NOT NULL,
    class_id UUID NULL,
    section_id UUID NULL,
    class_name VARCHAR(120) NOT NULL,
    section_name VARCHAR(80) NOT NULL DEFAULT 'Section A',
    roll_number VARCHAR(60) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PROMOTED', 'TRANSFERRED', 'ALUMNI', 'DROPPED')),
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_enrollment_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_enrollment_student_session UNIQUE (institution_id, session_name, student_id),
    CONSTRAINT fk_enrollment_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_enrollment_tenant_class FOREIGN KEY (institution_id, class_id)
        REFERENCES classes(institution_id, id) ON DELETE SET NULL (class_id),
    CONSTRAINT fk_enrollment_tenant_section FOREIGN KEY (institution_id, section_id)
        REFERENCES sections(institution_id, id) ON DELETE SET NULL (section_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_tenant_session ON enrollments(institution_id, session_name);

-- 7. Fee Payments, Explicit Reversals/Refunds & Immutable Receipts
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    student_id UUID NOT NULL,
    receipt_number VARCHAR(60) NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    student_name VARCHAR(255) NOT NULL,
    roll_number VARCHAR(60) NOT NULL,
    class_name VARCHAR(120) NOT NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD')),
    transaction_ref VARCHAR(120),
    cheque_number VARCHAR(80),
    bank_name VARCHAR(120),
    collected_by_user_id TEXT NULL REFERENCES "user"(id) ON DELETE SET NULL,
    collected_by_name VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PAID' CHECK (status IN ('PAID', 'REVERSED')),
    items JSONB NOT NULL DEFAULT '[]'::JSONB,
    paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_payment_receipt UNIQUE (institution_id, receipt_number),
    CONSTRAINT uq_payment_idempotency UNIQUE (institution_id, idempotency_key),
    CONSTRAINT fk_payment_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_payments_tenant_session ON payments(institution_id, session_name, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_student ON payments(institution_id, student_id, paid_at DESC);

CREATE TABLE IF NOT EXISTS payment_reversals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    payment_id UUID NOT NULL,
    student_id UUID NOT NULL,
    reversal_type VARCHAR(20) NOT NULL DEFAULT 'REVERSAL' CHECK (reversal_type IN ('REVERSAL', 'REFUND')),
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    reason TEXT NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    reversed_by_user_id TEXT NULL REFERENCES "user"(id) ON DELETE SET NULL,
    reversed_by_name VARCHAR(255) NOT NULL,
    reversed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_reversal_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_reversal_once_per_payment UNIQUE (institution_id, payment_id),
    CONSTRAINT uq_reversal_idempotency UNIQUE (institution_id, idempotency_key),
    CONSTRAINT fk_reversal_tenant_payment FOREIGN KEY (institution_id, payment_id)
        REFERENCES payments(institution_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_reversal_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    payment_id UUID NOT NULL,
    student_id UUID NOT NULL,
    receipt_number VARCHAR(60) NOT NULL,
    previous_balance_paise BIGINT NOT NULL CHECK (previous_balance_paise >= 0),
    paid_amount_paise BIGINT NOT NULL CHECK (paid_amount_paise > 0),
    remaining_balance_paise BIGINT NOT NULL CHECK (remaining_balance_paise >= 0),
    snapshot JSONB NOT NULL DEFAULT '{}'::JSONB,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_receipt_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_receipt_payment UNIQUE (institution_id, payment_id),
    CONSTRAINT uq_receipt_number UNIQUE (institution_id, receipt_number),
    CONSTRAINT fk_receipt_tenant_payment FOREIGN KEY (institution_id, payment_id)
        REFERENCES payments(institution_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_receipt_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_receipts_tenant_student ON receipts(institution_id, student_id, issued_at DESC);

-- 8. Session Rollover Snapshots
CREATE TABLE IF NOT EXISTS session_archives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL,
    closed_at DATE NOT NULL DEFAULT CURRENT_DATE,
    archived_students_count INT NOT NULL DEFAULT 0,
    total_collection_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_collection_paise >= 0),
    snapshot JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_session_archive_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_session_archive_name UNIQUE (institution_id, session_name)
);

CREATE INDEX IF NOT EXISTS idx_session_archives_tenant ON session_archives(institution_id, closed_at DESC);
