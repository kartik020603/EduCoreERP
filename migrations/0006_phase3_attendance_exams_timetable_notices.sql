-- EduCore ERP Migration 0006: Phase 3 Attendance, Examinations, Marks, Report Cards, Timetable & Notices
-- Multi-tenant safety: composite foreign keys + DB-level timetable double-booking unique indexes.

-- 1. Daily Student Attendance Records
CREATE TABLE IF NOT EXISTS attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    student_id UUID NOT NULL,
    student_name VARCHAR(255) NOT NULL,
    roll_number VARCHAR(60) NOT NULL,
    class_name VARCHAR(120) NOT NULL,
    attendance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED')),
    recorded_by_user_id TEXT NULL REFERENCES "user"(id) ON DELETE SET NULL,
    recorded_by_name VARCHAR(255) NOT NULL DEFAULT 'Staff',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_attendance_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_attendance_student_date UNIQUE (institution_id, student_id, attendance_date),
    CONSTRAINT fk_attendance_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_attendance_tenant_date_class
    ON attendance_records(institution_id, session_name, attendance_date, class_name);

-- 2. Examinations
CREATE TABLE IF NOT EXISTS examinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    name VARCHAR(180) NOT NULL,
    exam_type VARCHAR(30) NOT NULL CHECK (exam_type IN ('UNIT_TEST', 'HALF_YEARLY', 'ANNUAL', 'FINAL', 'PRE_BOARD', 'MOCK_TEST')),
    class_name VARCHAR(120) NOT NULL DEFAULT 'ALL',
    section_name VARCHAR(80) NOT NULL DEFAULT 'ALL',
    subject_name VARCHAR(150) NOT NULL DEFAULT 'ALL',
    max_marks INT NOT NULL DEFAULT 100 CHECK (max_marks > 0),
    pass_marks INT NOT NULL DEFAULT 40 CHECK (pass_marks >= 0),
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_exam_tenant_id UNIQUE (institution_id, id)
);

CREATE INDEX IF NOT EXISTS idx_exams_tenant_session ON examinations(institution_id, session_name, start_date DESC);

-- 3. Exam Marks
CREATE TABLE IF NOT EXISTS exam_marks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    exam_id UUID NOT NULL,
    student_id UUID NOT NULL,
    student_name VARCHAR(255) NOT NULL,
    class_name VARCHAR(120) NOT NULL,
    subject_name VARCHAR(150) NOT NULL,
    max_marks INT NOT NULL CHECK (max_marks > 0),
    pass_marks INT NOT NULL CHECK (pass_marks >= 0),
    marks_obtained NUMERIC(6, 2) NOT NULL CHECK (marks_obtained >= 0),
    grade VARCHAR(10) NOT NULL,
    result_status VARCHAR(10) NOT NULL CHECK (result_status IN ('PASS', 'FAIL')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_exam_mark_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_exam_student_subject UNIQUE (institution_id, exam_id, student_id, subject_name),
    CONSTRAINT fk_mark_tenant_exam FOREIGN KEY (institution_id, exam_id)
        REFERENCES examinations(institution_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_mark_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_marks_tenant_exam ON exam_marks(institution_id, exam_id);
CREATE INDEX IF NOT EXISTS idx_marks_tenant_student ON exam_marks(institution_id, student_id);

-- 4. Generated Report Cards (Configurable & Historical Snapshots)
CREATE TABLE IF NOT EXISTS report_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    exam_id UUID NOT NULL,
    student_id UUID NOT NULL,
    total_max INT NOT NULL CHECK (total_max > 0),
    total_obtained NUMERIC(8, 2) NOT NULL CHECK (total_obtained >= 0),
    percentage NUMERIC(5, 2) NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
    overall_grade VARCHAR(10) NOT NULL,
    class_rank INT NOT NULL DEFAULT 1,
    attendance_percent NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
    teacher_remarks TEXT NOT NULL DEFAULT '',
    principal_remarks TEXT NOT NULL DEFAULT '',
    snapshot JSONB NOT NULL DEFAULT '{}'::JSONB,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_report_card_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_report_card_exam_student UNIQUE (institution_id, exam_id, student_id),
    CONSTRAINT fk_rc_tenant_exam FOREIGN KEY (institution_id, exam_id)
        REFERENCES examinations(institution_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_rc_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE CASCADE
);

-- 5. Timetable Periods (Bell Schedule per Session)
CREATE TABLE IF NOT EXISTS timetable_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    period_number INT NOT NULL CHECK (period_number > 0),
    name VARCHAR(100) NOT NULL,
    time_range VARCHAR(80) NOT NULL,
    is_break BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_period_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT uq_period_num_session UNIQUE (institution_id, session_name, period_number)
);

-- 6. Timetable Entries (With DB-Level Conflict Constraints)
CREATE TABLE IF NOT EXISTS timetable_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    session_name VARCHAR(30) NOT NULL DEFAULT '2026-2027',
    class_name VARCHAR(120) NOT NULL,
    section_name VARCHAR(80) NOT NULL DEFAULT '',
    day_of_week VARCHAR(15) NOT NULL CHECK (day_of_week IN ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY')),
    period_number INT NOT NULL CHECK (period_number > 0),
    time_range VARCHAR(80) NOT NULL,
    subject_name VARCHAR(150) NOT NULL,
    teacher_id UUID NULL,
    teacher_name VARCHAR(255) NOT NULL DEFAULT '',
    room_number VARCHAR(80) NOT NULL DEFAULT '',
    is_break BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_tt_entry_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT fk_tt_tenant_teacher FOREIGN KEY (institution_id, teacher_id)
        REFERENCES teachers(institution_id, id) ON DELETE SET NULL (teacher_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_tt_class_slot
    ON timetable_entries(institution_id, session_name, class_name, section_name, day_of_week, period_number);

CREATE UNIQUE INDEX IF NOT EXISTS uq_tt_teacher_slot
    ON timetable_entries(institution_id, session_name, LOWER(teacher_name), day_of_week, period_number)
    WHERE is_break = FALSE AND BTRIM(teacher_name) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_tt_room_slot
    ON timetable_entries(institution_id, session_name, LOWER(room_number), day_of_week, period_number)
    WHERE is_break = FALSE AND BTRIM(room_number) <> '';

-- 7. Notices & Announcements
CREATE TABLE IF NOT EXISTS notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    author_user_id TEXT NULL REFERENCES "user"(id) ON DELETE SET NULL,
    author_name VARCHAR(255) NOT NULL,
    published_date DATE NOT NULL DEFAULT CURRENT_DATE,
    target VARCHAR(50) NOT NULL DEFAULT 'ALL',
    priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'URGENT')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_notice_tenant_id UNIQUE (institution_id, id)
);

CREATE INDEX IF NOT EXISTS idx_notices_tenant_date ON notices(institution_id, published_date DESC, created_at DESC);
