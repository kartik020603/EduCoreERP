-- EduCore ERP Migration 0003: Restricted App Role (NOBYPASSRLS) & Strict Row Level Security

-- 1. Restricted Application Database Role (cannot bypass RLS, cannot escalate privileges)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'educore_app') THEN
        CREATE ROLE educore_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
    ELSE
        ALTER ROLE educore_app WITH NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
    END IF;
END
$$;

-- 2. Transaction-Local Tenant Context Helper Functions (Safe with Connection Pooling via SET LOCAL)
CREATE OR REPLACE FUNCTION app_current_institution_id()
RETURNS UUID AS $$
DECLARE
    raw_val TEXT;
BEGIN
    raw_val := NULLIF(BTRIM(current_setting('app.current_institution_id', TRUE)), '');
    IF raw_val IS NULL THEN
        RETURN NULL;
    END IF;
    RETURN raw_val::UUID;
EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app_current_user_id()
RETURNS TEXT AS $$
BEGIN
    RETURN NULLIF(BTRIM(current_setting('app.current_user_id', TRUE)), '');
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app_is_super_admin()
RETURNS BOOLEAN AS $$
BEGIN
    IF COALESCE(NULLIF(current_setting('app.is_super_admin', TRUE), ''), 'false')::BOOLEAN = FALSE THEN
        RETURN FALSE;
    END IF;
    RETURN EXISTS (
        SELECT 1
        FROM user_profiles up
        WHERE up.user_id = app_current_user_id()
          AND up.is_super_admin = TRUE
          AND up.is_active = TRUE
    );
EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION app_has_institution_access(target_institution_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    IF target_institution_id IS NULL THEN
        RETURN FALSE;
    END IF;

    IF app_is_super_admin() THEN
        RETURN TRUE;
    END IF;

    IF app_current_institution_id() IS DISTINCT FROM target_institution_id THEN
        RETURN FALSE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM institution_memberships m
        WHERE m.institution_id = target_institution_id
          AND m.user_id = app_current_user_id()
          AND m.is_active = TRUE
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

-- 3. Enable and FORCE Row Level Security across all tenant-scoped tables
ALTER TABLE institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE institutions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_institutions_select ON institutions;
CREATE POLICY rls_institutions_select ON institutions
    FOR SELECT
    USING (app_is_super_admin() OR id = app_current_institution_id());

DROP POLICY IF EXISTS rls_institutions_modify ON institutions;
DROP POLICY IF EXISTS rls_institutions_insert ON institutions;
CREATE POLICY rls_institutions_insert ON institutions
    FOR INSERT
    WITH CHECK (app_is_super_admin());

DROP POLICY IF EXISTS rls_institutions_update ON institutions;
CREATE POLICY rls_institutions_update ON institutions
    FOR UPDATE
    USING (app_is_super_admin() OR app_has_institution_access(id))
    WITH CHECK (app_is_super_admin() OR app_has_institution_access(id));

DROP POLICY IF EXISTS rls_institutions_delete ON institutions;
CREATE POLICY rls_institutions_delete ON institutions
    FOR DELETE
    USING (app_is_super_admin());

ALTER TABLE institution_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE institution_settings FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_inst_settings_all ON institution_settings;
CREATE POLICY rls_inst_settings_all ON institution_settings
    FOR ALL
    USING (app_has_institution_access(institution_id))
    WITH CHECK (app_has_institution_access(institution_id));

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_user_profiles_select ON user_profiles;
CREATE POLICY rls_user_profiles_select ON user_profiles
    FOR SELECT
    USING (
        app_is_super_admin()
        OR user_id = app_current_user_id()
        OR EXISTS (
            SELECT 1 FROM institution_memberships m
            WHERE m.user_id = user_profiles.user_id
              AND m.institution_id = app_current_institution_id()
              AND app_has_institution_access(m.institution_id)
        )
    );

DROP POLICY IF EXISTS rls_user_profiles_update ON user_profiles;
CREATE POLICY rls_user_profiles_update ON user_profiles
    FOR UPDATE
    USING (app_is_super_admin() OR user_id = app_current_user_id())
    WITH CHECK (app_is_super_admin() OR user_id = app_current_user_id());

ALTER TABLE institution_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE institution_memberships FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_memberships_select ON institution_memberships;
CREATE POLICY rls_memberships_select ON institution_memberships
    FOR SELECT
    USING (
        app_is_super_admin()
        OR user_id = app_current_user_id()
        OR app_has_institution_access(institution_id)
    );

DROP POLICY IF EXISTS rls_memberships_insert ON institution_memberships;
CREATE POLICY rls_memberships_insert ON institution_memberships
    FOR INSERT
    WITH CHECK (app_has_institution_access(institution_id));

DROP POLICY IF EXISTS rls_memberships_update ON institution_memberships;
CREATE POLICY rls_memberships_update ON institution_memberships
    FOR UPDATE
    USING (app_has_institution_access(institution_id))
    WITH CHECK (app_has_institution_access(institution_id));

DROP POLICY IF EXISTS rls_memberships_delete ON institution_memberships;
CREATE POLICY rls_memberships_delete ON institution_memberships
    FOR DELETE
    USING (app_has_institution_access(institution_id));

ALTER TABLE institution_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE institution_subscriptions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_subscriptions_all ON institution_subscriptions;
CREATE POLICY rls_subscriptions_all ON institution_subscriptions
    FOR ALL
    USING (app_has_institution_access(institution_id))
    WITH CHECK (app_has_institution_access(institution_id));

ALTER TABLE saas_subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_subscription_payments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_saas_payments_all ON saas_subscription_payments;
CREATE POLICY rls_saas_payments_all ON saas_subscription_payments
    FOR ALL
    USING (app_has_institution_access(institution_id))
    WITH CHECK (app_has_institution_access(institution_id));

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_audit_logs_select ON audit_logs;
CREATE POLICY rls_audit_logs_select ON audit_logs
    FOR SELECT
    USING (app_is_super_admin() OR app_has_institution_access(institution_id));

DROP POLICY IF EXISTS rls_audit_logs_insert ON audit_logs;
CREATE POLICY rls_audit_logs_insert ON audit_logs
    FOR INSERT
    WITH CHECK (
        app_is_super_admin()
        OR app_has_institution_access(institution_id)
    );

-- 4. Least-Privilege Grants to Restricted Role educore_app
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON "user", "session", "account", "verification" FROM PUBLIC, educore_app;
GRANT USAGE ON SCHEMA public TO educore_app;

-- Reference / RBAC catalog reads
GRANT SELECT ON roles, permissions, role_permissions, subscription_plans TO educore_app;

-- Tenant-scoped tables enforced by RLS above
GRANT SELECT, INSERT, UPDATE, DELETE ON
    institutions,
    institution_settings,
    user_profiles,
    institution_memberships,
    institution_subscriptions,
    saas_subscription_payments
TO educore_app;

-- Audit logs are append-only for educore_app (no UPDATE or DELETE)
GRANT SELECT, INSERT ON audit_logs TO educore_app;

-- Public demo lead inserts allowed safely via server route
GRANT SELECT, INSERT, UPDATE ON demo_requests TO educore_app;
