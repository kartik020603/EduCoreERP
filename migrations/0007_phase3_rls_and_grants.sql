-- EduCore ERP Migration 0007: Phase 3 Strict Row Level Security & Least-Privilege Grants

-- 1. Student-scoped tables (attendance, marks, report cards):
--    Staff read/write within institution; STUDENT reads only own rows.
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_attendance_select ON attendance_records;
CREATE POLICY rls_attendance_select ON attendance_records
    FOR SELECT USING (app_can_access_student(institution_id, student_id));
DROP POLICY IF EXISTS rls_attendance_write ON attendance_records;
CREATE POLICY rls_attendance_write ON attendance_records
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE exam_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_marks FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_exam_marks_select ON exam_marks;
CREATE POLICY rls_exam_marks_select ON exam_marks
    FOR SELECT USING (app_can_access_student(institution_id, student_id));
DROP POLICY IF EXISTS rls_exam_marks_write ON exam_marks;
CREATE POLICY rls_exam_marks_write ON exam_marks
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE report_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_cards FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_report_cards_select ON report_cards;
CREATE POLICY rls_report_cards_select ON report_cards
    FOR SELECT USING (app_can_access_student(institution_id, student_id));
DROP POLICY IF EXISTS rls_report_cards_write ON report_cards;
CREATE POLICY rls_report_cards_write ON report_cards
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

-- 2. Institution-scoped academic & notices tables:
--    All active institution members can SELECT; only staff can write.
ALTER TABLE examinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE examinations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_examinations_select ON examinations;
CREATE POLICY rls_examinations_select ON examinations
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_examinations_write ON examinations;
CREATE POLICY rls_examinations_write ON examinations
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE timetable_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_periods FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_tt_periods_select ON timetable_periods;
CREATE POLICY rls_tt_periods_select ON timetable_periods
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_tt_periods_write ON timetable_periods;
CREATE POLICY rls_tt_periods_write ON timetable_periods
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_entries FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_tt_entries_select ON timetable_entries;
CREATE POLICY rls_tt_entries_select ON timetable_entries
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_tt_entries_write ON timetable_entries;
CREATE POLICY rls_tt_entries_write ON timetable_entries
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

ALTER TABLE notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE notices FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_notices_select ON notices;
CREATE POLICY rls_notices_select ON notices
    FOR SELECT USING (app_has_institution_access(institution_id));
DROP POLICY IF EXISTS rls_notices_write ON notices;
CREATE POLICY rls_notices_write ON notices
    FOR ALL USING (app_is_staff_member(institution_id)) WITH CHECK (app_is_staff_member(institution_id));

-- 3. Grants for restricted educore_app role
GRANT SELECT, INSERT, UPDATE, DELETE ON
    attendance_records,
    examinations,
    exam_marks,
    report_cards,
    timetable_periods,
    timetable_entries,
    notices
TO educore_app;
