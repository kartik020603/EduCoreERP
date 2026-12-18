-- EduCore ERP Migration 0002: Multi-Tenant Institutions, Profiles, RBAC, Memberships & Subscriptions
-- Zero floating-point money: all currency fields stored as integer paise (BIGINT).

-- 1. Institutions
CREATE TABLE IF NOT EXISTS institutions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(63) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    institution_type VARCHAR(50) NOT NULL CHECK (institution_type IN ('SCHOOL', 'COACHING', 'COMPUTER_INSTITUTE', 'COLLEGE')),
    affiliation_board VARCHAR(100),
    registration_number VARCHAR(100),
    contact_email VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(30) NOT NULL,
    website VARCHAR(255),
    logo_url TEXT,
    address_line1 VARCHAR(255) NOT NULL,
    address_line2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    country VARCHAR(100) NOT NULL DEFAULT 'India',
    academic_session VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_institutions_slug ON institutions(slug);
CREATE INDEX IF NOT EXISTS idx_institutions_active ON institutions(is_active);

-- 2. Institution Settings (1:1 per tenant)
CREATE TABLE IF NOT EXISTS institution_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    currency_symbol VARCHAR(5) NOT NULL DEFAULT '₹',
    receipt_prefix VARCHAR(15) NOT NULL DEFAULT 'RCP',
    receipt_next_number INT NOT NULL DEFAULT 1001,
    admission_number_prefix VARCHAR(15) NOT NULL DEFAULT 'ADM',
    admission_next_number INT NOT NULL DEFAULT 1001,
    primary_color VARCHAR(20) NOT NULL DEFAULT '#1e40af',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    working_days JSONB NOT NULL DEFAULT '["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"]'::JSONB,
    features_enabled JSONB NOT NULL DEFAULT '{"attendance": true, "fees": true, "exams": true, "timetable": true, "homework": true}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_institution_settings UNIQUE (institution_id)
);

-- 3. User Profiles (1:1 extension of Better Auth "user")
CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    login_id VARCHAR(80) UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    default_institution_id UUID REFERENCES institutions(id) ON DELETE SET NULL,
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_login_id ON user_profiles(login_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_default_inst ON user_profiles(default_institution_id);

-- 4. Roles & Permissions (RBAC)
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    is_system_role BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_role_tenant_code UNIQUE (institution_id, code)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_system_role_code ON roles(code) WHERE institution_id IS NULL;

CREATE TABLE IF NOT EXISTS permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(100) NOT NULL UNIQUE,
    module VARCHAR(50) NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- 5. Institution Memberships (Verified user <-> tenant <-> role link)
CREATE TABLE IF NOT EXISTS institution_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    role_code VARCHAR(50) NOT NULL CHECK (role_code IN ('INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'TEACHER', 'STUDENT')),
    student_id UUID NULL,
    portal_login_id VARCHAR(80),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_institution_membership UNIQUE (institution_id, user_id),
    CONSTRAINT uq_membership_tenant_id UNIQUE (institution_id, id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_tenant_user ON institution_memberships(institution_id, user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_user ON institution_memberships(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_membership_student_portal_login
    ON institution_memberships(institution_id, LOWER(portal_login_id))
    WHERE portal_login_id IS NOT NULL;

-- 6. SaaS Subscription Plans, Institution Subscriptions & Payments
CREATE TABLE IF NOT EXISTS subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    price_monthly_paise BIGINT NOT NULL CHECK (price_monthly_paise >= 0),
    price_annual_paise BIGINT NOT NULL CHECK (price_annual_paise >= 0),
    student_limit INT NOT NULL CHECK (student_limit > 0),
    staff_limit INT NOT NULL CHECK (staff_limit > 0),
    storage_mb INT NOT NULL DEFAULT 5000,
    features JSONB NOT NULL DEFAULT '{}'::JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS institution_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
    billing_cycle VARCHAR(20) NOT NULL DEFAULT 'MONTHLY' CHECK (billing_cycle IN ('MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUAL')),
    current_period_start DATE NOT NULL,
    current_period_end DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_subscription_tenant_id UNIQUE (institution_id, id)
);

CREATE INDEX IF NOT EXISTS idx_inst_subs_tenant ON institution_subscriptions(institution_id, status);

CREATE TABLE IF NOT EXISTS saas_subscription_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(60) NOT NULL UNIQUE,
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    subscription_id UUID NULL,
    plan_name VARCHAR(100) NOT NULL,
    billing_cycle VARCHAR(20) NOT NULL CHECK (billing_cycle IN ('MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUAL')),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD')),
    transaction_ref VARCHAR(120),
    paid_on DATE NOT NULL DEFAULT CURRENT_DATE,
    extended_until DATE NOT NULL,
    recorded_by_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    idempotency_key VARCHAR(120) NOT NULL UNIQUE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_saas_payment_tenant_sub FOREIGN KEY (institution_id, subscription_id)
        REFERENCES institution_subscriptions(institution_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_saas_payments_tenant ON saas_subscription_payments(institution_id, paid_on DESC);

-- 7. Public Website Demo Inquiries
CREATE TABLE IF NOT EXISTS demo_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_name VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    institution_type VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'ONBOARDED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Security & Financial Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID REFERENCES institutions(id) ON DELETE CASCADE,
    actor_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_name VARCHAR(100) NOT NULL,
    entity_id VARCHAR(120) NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_time ON audit_logs(institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_user_id, created_at DESC);
