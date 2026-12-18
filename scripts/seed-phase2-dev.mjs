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
const PINNACLE_ID = '33333333-3333-3333-3333-333333333333';
const SANDBOX_ID = '44444444-4444-4444-4444-444444444444';

async function main() {
  const fileEnv = loadEnvFile(path.join(process.cwd(), '.env.local'));
  const neonBranch = process.env.NEON_BRANCH || fileEnv.NEON_BRANCH || '';

  if (process.env.NODE_ENV === 'production' || neonBranch === 'production') {
    throw new Error('Development Phase 2 seed refused on production branch/environment.');
  }

  const dbUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  if (!dbUrl) throw new Error('Missing DATABASE_URL_UNPOOLED');

  const pool = new Pool({ connectionString: dbUrl });

  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Academic Sessions for all seeded institutions
      for (const instId of [KIMT_ID, DPC_ID, PINNACLE_ID, SANDBOX_ID]) {
        await client.query(
          `INSERT INTO academic_sessions (institution_id, session_name, is_current)
           VALUES ($1, '2026-2027', TRUE)
           ON CONFLICT (institution_id, session_name) DO UPDATE SET is_current = TRUE`,
          [instId]
        );
      }

      // 2. KIMT Faculty
      const kimtTeacher1 = '11111111-aaaa-1111-1111-000000000001';
      const kimtTeacher2 = '11111111-aaaa-1111-1111-000000000002';
      const dpcTeacher1 = '22222222-aaaa-2222-2222-000000000001';

      await client.query(
        `INSERT INTO teachers (id, institution_id, session_name, employee_id, full_name, email, phone, gender, designation, department, qualification, joining_date, assigned_subjects, assigned_classes, status)
         VALUES
           ($1, $4, '2026-2027', 'EMP-KIMT-001', 'Dr. Alok Nath', 'teacher@kimt.edu.in', '+91 98110 22334', 'MALE', 'Associate Professor', 'Computer Science', 'Ph.D (CS), M.Tech', '2020-07-15', '["Software Engineering","Cloud Computing"]'::JSONB, '["BCA 3rd Year"]'::JSONB, 'ACTIVE'),
           ($2, $4, '2026-2027', 'EMP-KIMT-002', 'Prof. Neha Kapoor', 'neha.kapoor@kimt.edu.in', '+91 98110 22335', 'FEMALE', 'Assistant Professor', 'Management', 'MBA, NET', '2021-08-01', '["Financial Accounting","Business Law"]'::JSONB, '["BBA 2nd Year"]'::JSONB, 'ACTIVE'),
           ($3, $5, '2026-2027', 'EMP-DPC-001', 'Mr. Rajesh Sharma', 'rajesh.sharma@dpc.edu.in', '+91 98123 11223', 'MALE', 'Senior PGT Mathematics', 'Mathematics', 'M.Sc (Maths), B.Ed', '2019-04-01', '["Mathematics"]'::JSONB, '["Class 10"]'::JSONB, 'ACTIVE')
         ON CONFLICT (id) DO NOTHING`,
        [kimtTeacher1, kimtTeacher2, dpcTeacher1, KIMT_ID, DPC_ID]
      );

      // 3. Classes & Sections
      const kimtCls1 = '11111111-bbbb-1111-1111-000000000001';
      const kimtCls2 = '11111111-bbbb-1111-1111-000000000002';
      const dpcCls1 = '22222222-bbbb-2222-2222-000000000001';

      await client.query(
        `INSERT INTO classes (id, institution_id, session_name, name, subjects)
         VALUES
           ($1, $4, '2026-2027', 'BCA 3rd Year', '["Software Engineering","Cloud Computing","Database Systems"]'::JSONB),
           ($2, $4, '2026-2027', 'BBA 2nd Year', '["Financial Accounting","Business Law"]'::JSONB),
           ($3, $5, '2026-2027', 'Class 10', '["Mathematics","Science","English"]'::JSONB)
         ON CONFLICT (id) DO NOTHING`,
        [kimtCls1, kimtCls2, dpcCls1, KIMT_ID, DPC_ID]
      );

      const kimtSec1 = '11111111-cccc-1111-1111-000000000001';
      const kimtSec2 = '11111111-cccc-1111-1111-000000000002';
      const dpcSec1 = '22222222-cccc-2222-2222-000000000001';

      await client.query(
        `INSERT INTO sections (id, institution_id, class_id, name, room_number, capacity, class_teacher_id, class_teacher_name)
         VALUES
           ($1, $4, $6, 'Section A', 'LT-101', 60, $9, 'Dr. Alok Nath'),
           ($2, $4, $7, 'Section A', 'LT-204', 60, $10, 'Prof. Neha Kapoor'),
           ($3, $5, $8, 'Section A', 'Room 10-A', 40, $11, 'Mr. Rajesh Sharma')
         ON CONFLICT (id) DO NOTHING`,
        [kimtSec1, kimtSec2, dpcSec1, KIMT_ID, DPC_ID, kimtCls1, kimtCls2, dpcCls1, kimtTeacher1, kimtTeacher2, dpcTeacher1]
      );

      // 4. Subjects
      await client.query(
        `INSERT INTO subjects (id, institution_id, session_name, name, code, subject_type, classes, assigned_teacher_id, assigned_teacher_name)
         VALUES
           ('11111111-dddd-1111-1111-000000000001', $1, '2026-2027', 'Software Engineering', 'BCA-301', 'THEORY', '["BCA 3rd Year"]'::JSONB, $3, 'Dr. Alok Nath'),
           ('11111111-dddd-1111-1111-000000000002', $1, '2026-2027', 'Cloud Computing', 'BCA-302', 'THEORY', '["BCA 3rd Year"]'::JSONB, $3, 'Dr. Alok Nath'),
           ('22222222-dddd-2222-2222-000000000001', $2, '2026-2027', 'Mathematics', 'MTH-10', 'THEORY', '["Class 10"]'::JSONB, $4, 'Mr. Rajesh Sharma')
         ON CONFLICT (id) DO NOTHING`,
        [KIMT_ID, DPC_ID, kimtTeacher1, dpcTeacher1]
      );

      // 5. Fee Heads & Discount Rules
      await client.query(
        `INSERT INTO fee_heads (id, institution_id, session_name, name, frequency, amount_paise, description)
         VALUES
           ('11111111-eeee-1111-1111-000000000001', $1, '2026-2027', 'Annual Academic Tuition', 'Annual', 4000000, 'Core degree tuition fee'),
           ('11111111-eeee-1111-1111-000000000002', $1, '2026-2027', 'Computer Lab & Library', 'Annual', 500000, 'Lab workstation and library access'),
           ('22222222-eeee-2222-2222-000000000001', $2, '2026-2027', 'Quarterly School Tuition', 'Quarterly', 1500000, 'CBSE composite tuition')
         ON CONFLICT (id) DO NOTHING`,
        [KIMT_ID, DPC_ID]
      );

      const kimtDisc1 = '11111111-ffff-1111-1111-000000000001';
      await client.query(
        `INSERT INTO discount_rules (id, institution_id, session_name, name, code, discount_type, value, description, applicable_to, is_active)
         VALUES
           ($1, $2, '2026-2027', 'Merit Scholarship (5000)', 'MERIT_5000', 'FIXED_AMOUNT', 5000, 'Flat ₹5,000 academic merit concession', 'ALL', TRUE),
           ('22222222-ffff-2222-2222-000000000001', $3, '2026-2027', 'Sibling Concession (20%)', 'SIBLING_20', 'PERCENTAGE', 20, '20% tuition waiver for second child', 'TUITION_FEE', TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [kimtDisc1, KIMT_ID, DPC_ID]
      );

      // 6. Students (KIMT & DPC strictly isolated; Clean Sandbox stays empty)
      const kimtStu1 = '11111111-5555-1111-1111-000000000001';
      const kimtStu2 = '11111111-5555-1111-1111-000000000002';
      const dpcStu1 = '22222222-5555-2222-2222-000000000001';

      await client.query(
        `INSERT INTO students (
           id, institution_id, session_name, admission_number, roll_number,
           first_name, last_name, gender, dob, blood_group, category, admission_date,
           class_id, section_id, class_name, section_name,
           parent_name, parent_phone, parent_email, emergency_phone, address, status,
           discount_rule_id, total_fee_paise, discount_paise, paid_fee_paise, balance_fee_paise,
           attendance_percent, portal_login_id, portal_user_id
         )
         VALUES
           ($1, $4, '2026-2027', 'ADM-2024-0042', 'BCA-24-01',
            'Aman', 'Verma', 'MALE', '2005-08-14', 'B+', 'General', '2024-07-01',
            $6, $9, 'BCA 3rd Year', 'Section A',
            'Rajendra Verma', '+91 98111 44556', 'rajendra.verma@example.com', '+91 98111 44557', 'Beta-2, Greater Noida, UP', 'ACTIVE',
            $12, 4500000, 500000, 2500000, 1500000,
            95.50, 'ADM-2024-0042', 'u_kimt_student_101'),
           ($2, $4, '2026-2027', 'ADM-2024-0043', 'BBA-24-12',
            'Priya', 'Singh', 'FEMALE', '2006-03-21', 'O+', 'General', '2024-07-05',
            $7, $10, 'BBA 2nd Year', 'Section A',
            'Mahesh Singh', '+91 98112 77889', 'mahesh.singh@example.com', '+91 98112 77880', 'Alpha-1, Greater Noida, UP', 'ACTIVE',
            NULL, 4500000, 0, 4500000, 0,
            98.00, 'ADM-2024-0043', NULL),
           ($3, $5, '2026-2027', 'DPC-2025-101', '10A-01',
            'Aarav', 'Gupta', 'MALE', '2011-05-10', 'A+', 'General', '2025-04-01',
            $8, $11, 'Class 10', 'Section A',
            'Sanjay Gupta', '+91 98100 55443', 'sanjay.gupta@example.com', '+91 98100 55444', 'Sector 21B, Faridabad', 'ACTIVE',
            NULL, 6000000, 0, 3000000, 3000000,
            96.20, 'DPC-2025-101', NULL)
         ON CONFLICT (id) DO NOTHING`,
        [
          kimtStu1, kimtStu2, dpcStu1,
          KIMT_ID, DPC_ID,
          kimtCls1, kimtCls2, dpcCls1,
          kimtSec1, kimtSec2, dpcSec1,
          kimtDisc1,
        ]
      );

      // Bind u_kimt_student_101 membership student_id to kimtStu1 for row-level student access enforcement
      await client.query(
        `UPDATE institution_memberships
         SET student_id = $1
         WHERE institution_id = $2 AND user_id = 'u_kimt_student_101'`,
        [kimtStu1, KIMT_ID]
      );

      // 7. Session Enrollments
      await client.query(
        `INSERT INTO enrollments (id, institution_id, session_name, student_id, class_id, section_id, class_name, section_name, roll_number, status)
         VALUES
           ('11111111-6666-1111-1111-000000000001', $1, '2026-2027', $3, $6, $9, 'BCA 3rd Year', 'Section A', 'BCA-24-01', 'ACTIVE'),
           ('11111111-6666-1111-1111-000000000002', $1, '2026-2027', $4, $7, $10, 'BBA 2nd Year', 'Section A', 'BBA-24-12', 'ACTIVE'),
           ('22222222-6666-2222-2222-000000000001', $2, '2026-2027', $5, $8, $11, 'Class 10', 'Section A', '10A-01', 'ACTIVE')
         ON CONFLICT (institution_id, session_name, student_id) DO NOTHING`,
        [KIMT_ID, DPC_ID, kimtStu1, kimtStu2, dpcStu1, kimtCls1, kimtCls2, dpcCls1, kimtSec1, kimtSec2, dpcSec1]
      );

      // 8. Seed Payments & Receipts matching seeded balances
      const kimtPay1 = '11111111-7777-1111-1111-000000000001';
      const dpcPay1 = '22222222-7777-2222-2222-000000000001';

      await client.query(
        `INSERT INTO payments (
           id, institution_id, session_name, student_id, receipt_number, idempotency_key,
           student_name, roll_number, class_name, amount_paise, payment_mode,
           transaction_ref, collected_by_name, status, items
         )
         VALUES
           ($1, $3, '2026-2027', $5, 'RCP-KIMT-1000', 'seed-kimt-pay-1000',
            'Aman Verma', 'BCA-24-01', 'BCA 3rd Year', 2500000, 'UPI',
            'UPI/SEED/1000', 'Accounts Officer (Seed)', 'PAID', '[{"headName":"Annual Academic Tuition","amountPaise":2500000}]'::JSONB),
           ($2, $4, '2026-2027', $6, 'RCP-DPC-1000', 'seed-dpc-pay-1000',
            'Aarav Gupta', '10A-01', 'Class 10', 3000000, 'BANK_TRANSFER',
            'NEFT/SEED/1000', 'Accounts Officer (Seed)', 'PAID', '[{"headName":"Quarterly School Tuition","amountPaise":3000000}]'::JSONB)
         ON CONFLICT (institution_id, receipt_number) DO NOTHING`,
        [kimtPay1, dpcPay1, KIMT_ID, DPC_ID, kimtStu1, dpcStu1]
      );

      await client.query(
        `INSERT INTO receipts (
           id, institution_id, session_name, payment_id, student_id, receipt_number,
           previous_balance_paise, paid_amount_paise, remaining_balance_paise, snapshot
         )
         VALUES
           ('11111111-8888-1111-1111-000000000001', $1, '2026-2027', $3, $5, 'RCP-KIMT-1000', 4000000, 2500000, 1500000, '{"mode":"UPI"}'::JSONB),
           ('22222222-8888-2222-2222-000000000001', $2, '2026-2027', $4, $6, 'RCP-DPC-1000', 6000000, 3000000, 3000000, '{"mode":"BANK_TRANSFER"}'::JSONB)
         ON CONFLICT (institution_id, receipt_number) DO NOTHING`,
        [KIMT_ID, DPC_ID, kimtPay1, dpcPay1, kimtStu1, dpcStu1]
      );

      await client.query('COMMIT');
      console.log('Development Phase 2 database seed completed cleanly.');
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
  console.error('Phase 2 seed failed:', err.message);
  process.exit(1);
});
