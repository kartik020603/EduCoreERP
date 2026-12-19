-- EduCore ERP Migration 0009: Allow migration owner role to switch via SET LOCAL ROLE educore_app
-- Defense-in-depth fallback when DATABASE_APP_URL is not yet configured separately from DATABASE_URL.
-- Note: Production deployments should still set DATABASE_APP_URL using educore_app directly.

DO $$
BEGIN
    EXECUTE format('GRANT educore_app TO %I', current_user);
EXCEPTION WHEN OTHERS THEN
    NULL;
END
$$;
