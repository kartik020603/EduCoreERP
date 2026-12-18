import assert from 'node:assert/strict';
import crypto from 'node:crypto';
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

function extractCookies(response) {
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
  }
  return '';
}

const KIMT_ID = '11111111-1111-1111-1111-111111111111';
const KIMT_STU_1 = '11111111-5555-1111-1111-000000000001';
const KIMT_STU_2 = '11111111-5555-1111-1111-000000000002';

async function main() {
  const fileEnv = loadEnvFile(path.join(process.cwd(), '.env.local'));
  const ownerUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  const baseUrl = process.env.TEST_BASE_URL || 'http://localhost:3000';
  const DEV_PASS = process.env.DEV_SEED_PASSWORD || 'EduCoreDev@2026';

  assert.ok(ownerUrl, 'Missing DATABASE_URL_UNPOOLED');
  const ownerPool = new Pool({ connectionString: ownerUrl });
  const suffix = crypto.randomUUID().slice(0, 6);

  let createdExamId = null;
  let createdNoticeId = null;
  const createdSlotIds = [];

  console.log('================================================================');
  console.log(' EduCore ERP Phase 3 — Attendance, Exams, Timetable & Portal Tests');
  console.log('================================================================');

  try {
    // [1] FORCE RLS on all 7 Phase 3 tables
    console.log('\n[TEST 1] Verifying FORCE RLS on all 7 Phase 3 tables...');
    const p3Tables = [
      'attendance_records',
      'examinations',
      'exam_marks',
      'report_cards',
      'timetable_periods',
      'timetable_entries',
      'notices',
    ];
    const rlsRes = await ownerPool.query(
      `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = ANY($1::text[])`,
      [p3Tables]
    );
    assert.equal(rlsRes.rows.length, p3Tables.length);
    for (const r of rlsRes.rows) {
      assert.equal(r.relrowsecurity, true);
      assert.equal(r.relforcerowsecurity, true);
    }
    console.log('✓ 7 Phase 3 tables verified with FORCE ROW LEVEL SECURITY.');

    // Authenticate Staff + Student
    const adminLogin = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ username: 'kimt-admin', password: DEV_PASS }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractCookies(adminLogin);

    const stuLogin = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ institutionId: KIMT_ID, studentUserId: 'ADM-2024-0042', password: DEV_PASS }),
    });
    assert.equal(stuLogin.status, 200);
    const stuCookie = extractCookies(stuLogin);

    // [2] Timetable Teacher & Room Double-Booking Prevention
    console.log('\n[TEST 2] Verifying Timetable teacher & room double-booking detection (409 Conflict)...');
    // Seeded: MONDAY Period 1 has Dr. Alok Nath in LT-101 for BCA 3rd Year Section A.
    // Trying to assign Dr. Alok Nath to BBA 2nd Year Section A on MONDAY Period 1 must return 409!
    const teacherClashRes = await fetch(`${baseUrl}/api/erp/timetable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        action: 'ADD_SLOT',
        className: 'BBA 2nd Year',
        sectionName: 'Section A',
        dayOfWeek: 'MONDAY',
        periodNumber: 1,
        timeRange: '09:00 AM - 10:00 AM',
        subject: 'Business Law',
        teacherName: 'Dr. Alok Nath',
        roomNumber: 'LT-204',
      }),
    });
    assert.equal(teacherClashRes.status, 409, 'Teacher double-booking must be blocked with 409');
    const teacherClashJson = await teacherClashRes.json();
    assert.match(teacherClashJson.conflictError, /Teacher Conflict/i);

    // Room collision test: different teacher (Prof. Neha Kapoor), same room LT-101 on MONDAY Period 1 -> 409!
    const roomClashRes = await fetch(`${baseUrl}/api/erp/timetable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        action: 'ADD_SLOT',
        className: 'BBA 2nd Year',
        sectionName: 'Section A',
        dayOfWeek: 'MONDAY',
        periodNumber: 1,
        timeRange: '09:00 AM - 10:00 AM',
        subject: 'Financial Accounting',
        teacherName: 'Prof. Neha Kapoor',
        roomNumber: 'LT-101',
      }),
    });
    assert.equal(roomClashRes.status, 409, 'Room double-booking must be blocked with 409');
    const roomClashJson = await roomClashRes.json();
    assert.match(roomClashJson.conflictError, /Room Conflict/i);

    // Valid non-conflicting slot succeeds
    const validSlotRes = await fetch(`${baseUrl}/api/erp/timetable`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        action: 'ADD_SLOT',
        className: 'BBA 2nd Year',
        sectionName: 'Section A',
        dayOfWeek: 'TUESDAY',
        periodNumber: 1,
        timeRange: '09:00 AM - 10:00 AM',
        subject: 'Financial Accounting',
        teacherName: 'Prof. Neha Kapoor',
        roomNumber: 'LT-204',
      }),
    });
    assert.equal(validSlotRes.status, 201);
    const validSlotJson = await validSlotRes.json();
    createdSlotIds.push(validSlotJson.slot.id);
    console.log('✓ Teacher double-booking, room collision (409) & valid slot verified.');

    // [3] Examination Creation (Single & All Subjects) + Server Grade/Report Card Engine
    console.log('\n[TEST 3] Verifying Examination marks calculation, report card persistence & attendance...');
    const createExamRes = await fetch(`${baseUrl}/api/erp/exams`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        action: 'CREATE_EXAM',
        name: `Unit Test ${suffix}`,
        type: 'UNIT_TEST',
        className: 'BCA 3rd Year',
        sectionName: 'Section A',
        subjectName: 'ALL',
        maxMarks: 100,
        passMarks: 40,
        startDate: '2026-12-01',
        endDate: '2026-12-05',
      }),
    });
    assert.equal(createExamRes.status, 200);
    const examJson = await createExamRes.json();
    createdExamId = examJson.exam.id;

    const saveMarksRes = await fetch(`${baseUrl}/api/erp/exams`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        action: 'SAVE_MARKS',
        marks: [
          {
            examId: createdExamId,
            studentId: KIMT_STU_1,
            studentName: 'Aman Verma',
            className: 'BCA 3rd Year',
            subjectName: 'Software Engineering',
            maxMarks: 100,
            passMarks: 40,
            marksObtained: 94,
          },
          {
            examId: createdExamId,
            studentId: KIMT_STU_1,
            studentName: 'Aman Verma',
            className: 'BCA 3rd Year',
            subjectName: 'Cloud Computing',
            maxMarks: 100,
            passMarks: 40,
            marksObtained: 86,
          },
        ],
      }),
    });
    assert.equal(saveMarksRes.status, 200);

    const rcCheck = await ownerPool.query(
      `SELECT total_max, total_obtained, percentage, overall_grade
       FROM report_cards WHERE institution_id = $1 AND exam_id = $2 AND student_id = $3`,
      [KIMT_ID, createdExamId, KIMT_STU_1]
    );
    assert.equal(rcCheck.rows.length, 1);
    assert.equal(Number(rcCheck.rows[0].total_max), 200);
    assert.equal(Number(rcCheck.rows[0].total_obtained), 180);
    assert.equal(Number(rcCheck.rows[0].percentage), 90);
    assert.equal(rcCheck.rows[0].overall_grade, 'A2');

    // Attendance marking + Student Portal isolation
    const attRes = await fetch(`${baseUrl}/api/erp/attendance`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        records: [
          {
            studentId: KIMT_STU_1,
            studentName: 'Aman Verma',
            rollNumber: 'BCA-24-01',
            className: 'BCA 3rd Year',
            date: '2026-12-18',
            status: 'PRESENT',
          },
          {
            studentId: KIMT_STU_2,
            studentName: 'Priya Singh',
            rollNumber: 'BBA-24-12',
            className: 'BBA 2nd Year',
            date: '2026-12-18',
            status: 'ABSENT',
          },
        ],
      }),
    });
    assert.equal(attRes.status, 200);

    const noticeRes = await fetch(`${baseUrl}/api/erp/notices`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        title: `Phase3 Test Notice ${suffix}`,
        content: 'Automated academic verification notice.',
        target: 'ALL',
        priority: 'NORMAL',
      }),
    });
    assert.equal(noticeRes.status, 201);
    const noticeJson = await noticeRes.json();
    createdNoticeId = noticeJson.notice.id;

    // [4] Student Portal RLS Isolation on Marks & Attendance + Staff-Only Write Check
    console.log('\n[TEST 4] Verifying Student Portal marks/attendance RLS isolation & write rejection...');
    const stuWsRes = await fetch(`${baseUrl}/api/erp/workspace`, {
      headers: { cookie: stuCookie },
    });
    assert.equal(stuWsRes.status, 200);
    const stuWs = await stuWsRes.json();
    assert.ok(stuWs.workspace.attendance.every((a) => a.studentId === KIMT_STU_1), 'Student must see only own attendance');
    assert.ok(stuWs.workspace.marks.every((m) => m.studentId === KIMT_STU_1), 'Student must see only own marks');

    const stuWriteAtt = await fetch(`${baseUrl}/api/erp/attendance`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: stuCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        records: [{ studentId: KIMT_STU_1, studentName: 'Aman Verma', rollNumber: 'BCA-24-01', className: 'BCA 3rd Year', date: '2026-12-18', status: 'PRESENT' }],
      }),
    });
    assert.equal(stuWriteAtt.status, 403, 'STUDENT role must be blocked from marking attendance');

    console.log('✓ Marks, percentage/grade, report card persistence, attendance & student RLS verified.');
    console.log('\n================================================================');
    console.log(' ALL PHASE 3 ACADEMIC, TIMETABLE & PORTAL TESTS PASSED');
    console.log('================================================================');
  } finally {
    if (createdExamId) {
      await ownerPool.query(`DELETE FROM examinations WHERE id = $1`, [createdExamId]).catch(() => {});
    }
    if (createdNoticeId) {
      await ownerPool.query(`DELETE FROM notices WHERE id = $1`, [createdNoticeId]).catch(() => {});
    }
    for (const sid of createdSlotIds) {
      await ownerPool.query(`DELETE FROM timetable_entries WHERE id = $1`, [sid]).catch(() => {});
    }
    await ownerPool.query(`DELETE FROM attendance_records WHERE attendance_date = '2026-12-18' AND institution_id = $1`, [KIMT_ID]).catch(() => {});
    await ownerPool.end();
  }
}

main().catch((err) => {
  console.error('\nPHASE 3 TEST FAILED:', err);
  process.exit(1);
});
