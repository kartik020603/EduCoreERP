-- EduCore ERP Migration 0005: Phase 2 Strict Row Level Security & Least-Privilege Grants

-- 1. Staff vs Student RLS helpers
CREATE OR REPLACE FUNCTION app_is_staff_member(target_institution_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    IF NOT app_has_institution_access(target_institution_id) THEN
        RETURN FALSE;
    END IF;

    IF app_is_super_admin() THEN
        RETURN TRUE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM institution_memberships m
        WHERE m.institution_id = target_institution_id
          AND m.user_id = app_current_user_id()
          AND m.is_active = TRUE
          AND m.role_code IN ('INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'TEACHER')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION app_can_access_student(target_institution_id UUID, target_student_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_role VARCHAR(50);
    v_linked_student_id UUID;
BEGIN
    IF NOT app_has_institution_access(target_institution_id) THEN
        RETURN FALSE;
    END IF;

    IF app_is_super_admin() THEN
        RETURN TRUE;
    END IF;

    SELECT m.role_code, m.student_id
    INTO v_role, v_linked_student_id
    FROM institution_memberships m
    WHERE m.institution_id = target_institution_id
      AND m.user_id = app_current_user_id()
      AND m.is_active = TRUE
    LIMIT 1;

    IF v_role IS NULL THEN
        RETURN FALSE;
    END IF;

    IF v_role IN ('INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'TEACHER') THEN
        RETURN TRUE;
    END IF;

    IF v_role = 'STUDENT' THEN
        RETURN (
            (v_linked_student_id IS NOT NULL AND v_linked_student_id = target_student_id)
            OR EXISTS (
                SELECT 1
                FROM students s
                WHERE s.institution_id = target_institution_id
                  AND s.id = target_student_id
                  AND s.portal_user_id = app_current_user_id()
            )
        );
    END IF;

    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

-- 2. Enable and FORCE RLS on all Phase 2 tenant-owned tables
ALTER TABLE academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_academic_sessions_select ON academic_sessions;
CREATE POLICY rls_academic_sessions_select ON academic_sessions
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_academic_sessions_write ON academic_sessions;
CREATE POLICY rls_academic_sessions_write ON academic_sessions
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_teachers_select ON teachers;
CREATE POLICY rls_teachers_select ON teachers
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_teachers_write ON teachers;
CREATE POLICY rls_teachers_write ON teachers
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_classes_select ON classes;
CREATE POLICY rls_classes_select ON classes
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_classes_write ON classes;
CREATE POLICY rls_classes_write ON classes
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE sections FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_sections_select ON sections;
CREATE POLICY rls_sections_select ON sections
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_sections_write ON sections;
CREATE POLICY rls_sections_write ON sections
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_subjects_select ON subjects;
CREATE POLICY rls_subjects_select ON subjects
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_subjects_write ON subjects;
CREATE POLICY rls_subjects_write ON subjects
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE fee_heads ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_heads FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_fee_heads_select ON fee_heads;
CREATE POLICY rls_fee_heads_select ON fee_heads
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_fee_heads_write ON fee_heads;
CREATE POLICY rls_fee_heads_write ON fee_heads
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_structures FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_fee_structures_select ON fee_structures;
CREATE POLICY rls_fee_structures_select ON fee_structures
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_fee_structures_write ON fee_structures;
CREATE POLICY rls_fee_structures_write ON fee_structures
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE discount_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_rules FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_discount_rules_select ON discount_rules;
CREATE POLICY rls_discount_rules_select ON discount_rules
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_discount_rules_write ON discount_rules;
CREATE POLICY rls_discount_rules_write ON discount_rules
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

-- Students & enrollments: staff can manage within tenant; STUDENT sees only own row
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE students FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_students_select ON students;
CREATE POLICY rls_students_select ON students
    FOR SELECT USING (app_can_access_student(institution_id, id));
DROP POLICY IF EXISTS rls_students_insert ON students;
CREATE POLICY rls_students_insert ON students
    FOR INSERT WITH CHECK (app_is_staff_member(institution_id));
DROP POLICY IF EXISTS rls_students_update ON students;
CREATE POLICY rls_students_update ON students
    FOR UPDATE USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));
DROP POLICY IF EXISTS rls_students_delete ON students;
CREATE POLICY rls_students_delete ON students
    FOR DELETE USING (app_is_staff_member(institution_id));

ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_enrollments_select ON enrollments;
CREATE POLICY rls_enrollments_select ON enrollments
    FOR SELECT USING (app_can_access_student(institution_id, student_id));
DROP POLICY IF EXISTS rls_enrollments_insert ON enrollments;
CREATE POLICY rls_enrollments_insert ON enrollments
    FOR INSERT WITH CHECK (app_is_staff_member(institution_id));
DROP POLICY IF EXISTS rls_enrollments_update ON enrollments;
CREATE POLICY rls_enrollments_update ON enrollments
    FOR UPDATE USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));
DROP POLICY IF EXISTS rls_enrollments_delete ON enrollments;
CREATE POLICY rls_enrollments_delete ON enrollments
    FOR DELETE USING (app_is_staff_member(institution_id));

-- Payments, Reversals & Receipts: staff write; student reads only own rows
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_payments_select ON payments;
CREATE POLICY rls_payments_select ON payments
    FOR SELECT USING (app_can_access_student(institution_id, student_id));
DROP POLICY IF EXISTS rls_payments_insert ON payments;
CREATE POLICY rls_payments_insert ON payments
    FOR INSERT WITH CHECK (app_is_staff_member(institution_id));
DROP POLICY IF EXISTS rls_payments_update ON payments;
CREATE POLICY rls_payments_update ON payments
    FOR UPDATE USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE payment_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_reversals FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_payment_reversals_select ON payment_reversals;
CREATE POLICY rls_payment_reversals_select ON payment_reversals
    FOR SELECT USING (app_can_access_student(institution_id, student_id));
DROP POLICY IF EXISTS rls_payment_reversals_insert ON payment_reversals;
CREATE POLICY rls_payment_reversals_insert ON payment_reversals
    FOR INSERT WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_receipts_select ON receipts;
CREATE POLICY rls_receipts_select ON receipts
    FOR SELECT USING (app_can_access_student(institution_id, student_id));
DROP POLICY IF EXISTS rls_receipts_insert ON receipts;
CREATE POLICY rls_receipts_insert ON receipts
    FOR INSERT WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE session_archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_archives FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_session_archives_select ON session_archives;
CREATE POLICY rls_session_archives_select ON session_archives
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_session_archives_write ON session_archives;
CREATE POLICY rls_session_archives_write ON session_archives
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

-- 3. Least-Privilege Grants for educore_app
GRANT SELECT, INSERT, UPDATE, DELETE ON
    academic_sessions,
    teachers,
    classes,
    sections,
    subjects,
    fee_heads,
    fee_structures,
    discount_rules,
    students,
    enrollments,
    session_archives
TO educore_app;

-- Financial ledger tables forbid DELETE on educore_app
GRANT SELECT, INSERT, UPDATE ON payments TO educore_app;
GRANT SELECT, INSERT ON payment_reversals, receipts TO educore_app;
