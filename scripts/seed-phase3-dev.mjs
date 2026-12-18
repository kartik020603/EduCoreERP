import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    map[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return map;
}

function normalizePgUrl(rawUrl) {
  if (!rawUrl) return rawUrl;
  try {
    const u = new URL(rawUrl);
    if (u.searchParams.get('sslmode') === 'require' && !u.searchParams.get('uselibpqcompat')) {
      u.searchParams.set('sslmode', 'verify-full');
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

const KIMT_ID = '11111111-1111-1111-1111-111111111111';
const DPC_ID = '22222222-2222-2222-2222-222222222222';
const KIMT_STU_1 = '11111111-5555-1111-1111-000000000001';
const KIMT_STU_2 = '11111111-5555-1111-1111-000000000002';

async function main() {
  const fileEnv = loadEnvFile(path.join(process.cwd(), '.env.local'));
  const neonBranch = process.env.NEON_BRANCH || fileEnv.NEON_BRANCH || '';

  if (process.env.NODE_ENV === 'production' || neonBranch === 'production') {
    throw new Error('Development Phase 3 seed refused on production branch/environment.');
  }

  const dbUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  if (!dbUrl) throw new Error('Missing DATABASE_URL_UNPOOLED');

  const pool = new Pool({ connectionString: dbUrl });

  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Timetable Periods for KIMT & DPC
      const kimtPeriods = [
        [1, 'Period 1', '09:00 AM - 10:00 AM', false],
        [2, 'Period 2', '10:00 AM - 11:00 AM', false],
        [3, 'Short Break', '11:00 AM - 11:15 AM', true],
        [4, 'Period 3', '11:15 AM - 12:15 PM', false],
      ];
      for (const [num, name, timeRange, isBreak] of kimtPeriods) {
        await client.query(
          `INSERT INTO timetable_periods (institution_id, session_name, period_number, name, time_range, is_break)
           VALUES ($1, '2026-2027', $2, $3, $4, $5)
           ON CONFLICT (institution_id, session_name, period_number) DO NOTHING`,
          [KIMT_ID, num, name, timeRange, isBreak]
        );
      }

      await client.query(
        `INSERT INTO timetable_periods (institution_id, session_name, period_number, name, time_range, is_break)
         VALUES ($1, '2026-2027', 1, 'Period 1', '08:00 AM - 08:45 AM', FALSE)
         ON CONFLICT (institution_id, session_name, period_number) DO NOTHING`,
        [DPC_ID]
      );

      // 2. Sample Timetable Entries
      await client.query(
        `INSERT INTO timetable_entries (
           institution_id, session_name, class_name, section_name, day_of_week,
           period_number, time_range, subject_name, teacher_name, room_number, is_break
         )
         VALUES
           ($1, '2026-2027', 'BCA 3rd Year', 'Section A', 'MONDAY', 1, '09:00 AM - 10:00 AM', 'Software Engineering', 'Dr. Alok Nath', 'LT-101', FALSE),
           ($1, '2026-2027', 'BCA 3rd Year', 'Section A', 'MONDAY', 2, '10:00 AM - 11:00 AM', 'Cloud Computing', 'Dr. Alok Nath', 'LT-101', FALSE),
           ($2, '2026-2027', 'Class 10', 'Section A', 'MONDAY', 1, '08:00 AM - 08:45 AM', 'Mathematics', 'Mr. Rajesh Sharma', 'Room 10-A', FALSE)
         ON CONFLICT DO NOTHING`,
        [KIMT_ID, DPC_ID]
      );

      // 3. Examinations & Marks
      const kimtExam1 = '11111111-9999-1111-1111-000000000001';
      await client.query(
        `INSERT INTO examinations (
           id, institution_id, session_name, name, exam_type,
           class_name, section_name, subject_name, max_marks, pass_marks, start_date, end_date, is_published
         )
         VALUES (
           $1, $2, '2026-2027', 'Mid-Semester Assessment 2026', 'HALF_YEARLY',
           'BCA 3rd Year', 'Section A', 'ALL', 100, 40, '2026-10-15', '2026-10-25', TRUE
         )
         ON CONFLICT (id) DO NOTHING`,
        [kimtExam1, KIMT_ID]
      );

      await client.query(
        `INSERT INTO exam_marks (
           institution_id, session_name, exam_id, student_id, student_name,
           class_name, subject_name, max_marks, pass_marks, marks_obtained, grade, result_status
         )
         VALUES
           ($1, '2026-2027', $2, $3, 'Aman Verma', 'BCA 3rd Year', 'Software Engineering', 100, 40, 88, 'A2', 'PASS'),
           ($1, '2026-2027', $2, $3, 'Aman Verma', 'BCA 3rd Year', 'Cloud Computing', 100, 40, 92, 'A1', 'PASS')
         ON CONFLICT (institution_id, exam_id, student_id, subject_name) DO NOTHING`,
        [KIMT_ID, kimtExam1, KIMT_STU_1]
      );

      // 4. Attendance Sample
      await client.query(
        `INSERT INTO attendance_records (
           institution_id, session_name, student_id, student_name, roll_number, class_name,
           attendance_date, status, recorded_by_name
         )
         VALUES
           ($1, '2026-2027', $2, 'Aman Verma', 'BCA-24-01', 'BCA 3rd Year', CURRENT_DATE, 'PRESENT', 'Dr. Alok Nath'),
           ($1, '2026-2027', $3, 'Priya Singh', 'BBA-24-12', 'BBA 2nd Year', CURRENT_DATE, 'PRESENT', 'Prof. Neha Kapoor')
         ON CONFLICT (institution_id, student_id, attendance_date) DO NOTHING`,
        [KIMT_ID, KIMT_STU_1, KIMT_STU_2]
      );

      // 5. Notices
      await client.query(
        `INSERT INTO notices (id, institution_id, title, content, author_name, published_date, target, priority)
         VALUES
           ('11111111-aaaa-9999-1111-000000000001', $1, 'Mid-Semester Practical Examination Schedule', 'All BCA 3rd Year students are advised to submit lab files by Friday.', 'Dr. S. K. Verma (INSTITUTION ADMIN)', CURRENT_DATE, 'ALL', 'URGENT'),
           ('22222222-aaaa-9999-2222-000000000001', $2, 'Parent-Teacher Meeting Notification', 'PTM for Class 10 will be held this Saturday from 09:00 AM to 01:00 PM.', 'Mrs. Sunita Malhotra (INSTITUTION ADMIN)', CURRENT_DATE, 'PARENTS', 'NORMAL')
         ON CONFLICT (id) DO NOTHING`,
        [KIMT_ID, DPC_ID]
      );

      await client.query('COMMIT');
      console.log('Development Phase 3 database seed completed cleanly.');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Phase 3 seed failed:', err.message);
  process.exit(1);
});
