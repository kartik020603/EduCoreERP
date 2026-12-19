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
  const raw = response.headers.get('set-cookie') || '';
  return raw
    .split(',')
    .map((c) => c.split(';')[0].trim())
    .filter(Boolean)
    .join('; ');
}

const KIMT_ID = '11111111-1111-1111-1111-111111111111';
const DPC_ID = '22222222-2222-2222-2222-222222222222';
const DPC_STUDENT_ID = '22222222-5555-2222-2222-000000000001';
const KIMT_MERIT_DISCOUNT = '11111111-ffff-1111-1111-000000000001';

async function main() {
  const fileEnv = loadEnvFile(path.join(process.cwd(), '.env.local'));
  const ownerUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  const appUrl = normalizePgUrl(process.env.DATABASE_APP_URL || fileEnv.DATABASE_APP_URL);
  const baseUrl = process.env.TEST_BASE_URL || 'http://localhost:3000';
  const DEV_PASS = process.env.DEV_SEED_PASSWORD || 'EduCoreDev@2026';

  assert.ok(ownerUrl, 'Missing DATABASE_URL_UNPOOLED');
  assert.ok(appUrl, 'Missing DATABASE_APP_URL');

  const ownerPool = new Pool({ connectionString: ownerUrl });
  const appPool = new Pool({ connectionString: appUrl });
  let createdStudentId = null;
  let createdPortalUserId = null;
  const uniqueSuffix = crypto.randomUUID().slice(0, 8);

  console.log('================================================================');
  console.log(' EduCore ERP Phase 2 — Academic, ACID Fee Ledger & RLS Tests');
  console.log('================================================================');

  try {
    // [1] FORCE RLS + Immutable Financial Ledger Privileges
    console.log('\n[TEST 1] Verifying FORCE RLS on 14 Phase 2 tables & zero DELETE on financial ledgers...');
    const phase2Tables = [
      'academic_sessions',
      'teachers',
      'classes',
      'sections',
      'subjects',
      'fee_heads',
      'fee_structures',
      'discount_rules',
      'students',
      'enrollments',
      'payments',
      'payment_reversals',
      'receipts',
      'session_archives',
    ];
    const rlsRes = await ownerPool.query(
      `SELECT relname, relrowsecurity, relforcerowsecurity
       FROM pg_class WHERE relname = ANY($1::text[])`,
      [phase2Tables]
    );
    assert.equal(rlsRes.rows.length, phase2Tables.length, 'All 14 Phase 2 tables must exist');
    for (const r of rlsRes.rows) {
      assert.equal(r.relrowsecurity, true, `RLS must be enabled on ${r.relname}`);
      assert.equal(r.relforcerowsecurity, true, `FORCE RLS must be enabled on ${r.relname}`);
    }

    const delPrivRes = await ownerPool.query(
      `SELECT
         has_table_privilege('educore_app', 'payments', 'DELETE') AS del_payments,
         has_table_privilege('educore_app', 'receipts', 'DELETE') AS del_receipts,
         has_table_privilege('educore_app', 'payment_reversals', 'DELETE') AS del_reversals`
    );
    assert.equal(delPrivRes.rows[0].del_payments, false, 'educore_app must NOT have DELETE on payments');
    assert.equal(delPrivRes.rows[0].del_receipts, false, 'educore_app must NOT have DELETE on receipts');
    assert.equal(delPrivRes.rows[0].del_reversals, false, 'educore_app must NOT have DELETE on payment_reversals');

    // Composite FK rejects cross-tenant student reference on payment insert
    const appClient = await appPool.connect();
    try {
      await appClient.query('BEGIN');
      await appClient.query(
        `SELECT
           set_config('app.current_institution_id', $1, TRUE),
           set_config('app.current_user_id', 'u_kimt_admin', TRUE),
           set_config('app.is_super_admin', 'false', TRUE)`,
        [KIMT_ID]
      );
      await assert.rejects(
        () =>
          appClient.query(
            `INSERT INTO payments (
               institution_id, session_name, student_id, receipt_number, idempotency_key,
               student_name, roll_number, class_name, amount_paise, payment_mode, collected_by_name
             ) VALUES (
               $1, '2026-2027', $2, 'RCP-BAD-9999', 'bad-fk-test',
               'Cross Tenant', 'X-1', 'Class 10', 1000, 'CASH', 'Tester'
             )`,
            [KIMT_ID, DPC_STUDENT_ID]
          ),
        (err) => err.code === '23503',
        'Composite FK must block linking KIMT payment to DPC student'
      );
      await appClient.query('ROLLBACK');
    } finally {
      appClient.release();
    }
    console.log('✓ 14 Phase 2 FORCE RLS policies, immutable ledger privileges & composite FKs verified.');

    // [2] HTTP Authentication + Student-Level RLS Isolation
    console.log('\n[TEST 2] Verifying Staff vs Student RLS isolation over HTTP APIs...');
    const adminLogin = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ username: 'kimt-admin', password: DEV_PASS }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractCookies(adminLogin);

    const kimtWsRes = await fetch(`${baseUrl}/api/erp/workspace`, {
      headers: { cookie: adminCookie },
    });
    assert.equal(kimtWsRes.status, 200);
    const kimtWs = await kimtWsRes.json();
    assert.equal(kimtWs.workspace.institution.slug, 'kimt');
    assert.ok(
      kimtWs.workspace.students.every((s) => s.institutionId === KIMT_ID),
      'Workspace must only return KIMT students'
    );
    assert.ok(
      !kimtWs.workspace.students.some((s) => s.admissionNumber === 'DPC-2025-101'),
      'Workspace must never leak DPC students'
    );

    // Student login sees ONLY own student record under PostgreSQL RLS
    const stuLogin = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ institutionId: KIMT_ID, studentUserId: 'ADM-2024-0042', password: DEV_PASS }),
    });
    assert.equal(stuLogin.status, 200);
    const stuCookie = extractCookies(stuLogin);
    const stuWsRes = await fetch(`${baseUrl}/api/erp/workspace`, {
      headers: { cookie: stuCookie },
    });
    assert.equal(stuWsRes.status, 200);
    const stuWs = await stuWsRes.json();
    assert.equal(stuWs.workspace.students.length, 1, 'STUDENT role must only see own student row');
    assert.equal(stuWs.workspace.students[0].admissionNumber, 'ADM-2024-0042');

    // STUDENT role cannot admit students or collect payments (403 RBAC)
    const stuDeniedRes = await fetch(`${baseUrl}/api/erp/students`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: stuCookie, origin: baseUrl },
      body: JSON.stringify({ admissionNumber: 'HACK-1', firstName: 'Hack', className: 'BCA 3rd Year', parentName: 'P', parentPhone: '123' }),
    });
    assert.equal(stuDeniedRes.status, 403, 'STUDENT role must receive 403 on student admission');
    console.log('✓ Tenant workspace isolation, student self-row RLS & RBAC 403 enforcement verified.');

    // [3] Student Admission + ACID Payment + Idempotency + Concurrency + Explicit Reversal
    console.log('\n[TEST 3] Verifying ACID admission, idempotency, concurrent double-spend lock & reversal...');
    const testAdmNo = `ADM-T2-${uniqueSuffix}`;
    const admRes = await fetch(`${baseUrl}/api/erp/students`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        admissionNumber: testAdmNo,
        rollNumber: `T2-${uniqueSuffix}`,
        firstName: 'Phase2',
        lastName: 'Tester',
        gender: 'FEMALE',
        className: 'BCA 3rd Year',
        sectionName: 'Section A',
        parentName: 'Guardian Tester',
        parentPhone: '+91 90000 11111',
        totalFeePaise: 1000000, // ₹10,000
        discountRuleId: KIMT_MERIT_DISCOUNT, // Flat ₹5,000 off -> net balance ₹5,000 (500000 paise)
        portalLoginId: testAdmNo,
      }),
    });
    assert.equal(admRes.status, 201, 'Student admission must return 201');
    const admJson = await admRes.json();
    createdStudentId = admJson.student.id;
    assert.equal(admJson.student.discountPaise, 500000, 'Server must compute ₹5,000 discount cleanly');
    assert.equal(admJson.student.balanceFeePaise, 500000, 'Server must compute ₹5,000 net balance');

    // Collect ₹3,000 with idempotency key
    const idemKey1 = `pay-idem-${uniqueSuffix}-1`;
    const pay1Res = await fetch(`${baseUrl}/api/erp/fees/collect`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        studentId: createdStudentId,
        amountPaise: 300000,
        paymentMode: 'UPI',
        idempotencyKey: idemKey1,
      }),
    });
    assert.equal(pay1Res.status, 201, 'First payment must return 201 Created');
    const pay1Json = await pay1Res.json();
    assert.equal(pay1Json.idempotentReplay, false);
    assert.equal(pay1Json.student.balanceFeePaise, 200000, 'Balance after ₹3,000 payment must be ₹2,000');
    const firstPaymentId = pay1Json.transaction.id;
    const firstReceipt = pay1Json.transaction.receiptNumber;

    // Replay same idempotencyKey -> returns same receipt, ZERO second deduction
    const replayRes = await fetch(`${baseUrl}/api/erp/fees/collect`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        studentId: createdStudentId,
        amountPaise: 300000,
        paymentMode: 'UPI',
        idempotencyKey: idemKey1,
      }),
    });
    assert.equal(replayRes.status, 200, 'Idempotent replay must return 200 without duplicating');
    const replayJson = await replayRes.json();
    assert.equal(replayJson.idempotentReplay, true);
    assert.equal(replayJson.transaction.receiptNumber, firstReceipt);
    assert.equal(replayJson.student.balanceFeePaise, 200000, 'Replay must NOT deduct twice');

    // Concurrent race test: remaining balance is 200000 paise. Fire two simultaneous ₹2,000 requests!
    const [concA, concB] = await Promise.all([
      fetch(`${baseUrl}/api/erp/fees/collect`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
        body: JSON.stringify({
          institutionId: KIMT_ID,
          studentId: createdStudentId,
          amountPaise: 200000,
          paymentMode: 'CASH',
          idempotencyKey: `conc-a-${uniqueSuffix}`,
        }),
      }),
      fetch(`${baseUrl}/api/erp/fees/collect`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
        body: JSON.stringify({
          institutionId: KIMT_ID,
          studentId: createdStudentId,
          amountPaise: 200000,
          paymentMode: 'CASH',
          idempotencyKey: `conc-b-${uniqueSuffix}`,
        }),
      }),
    ]);

    const statuses = [concA.status, concB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409], 'Concurrent FOR UPDATE lock must allow 1 settle (201) and reject 1 over-collection (409)');

    // Explicit reversal of firstPaymentId (₹3,000) -> status becomes REVERSED, balance becomes 300000
    const revRes = await fetch(`${baseUrl}/api/erp/fees/reverse`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        paymentId: firstPaymentId,
        reversalType: 'REVERSAL',
        reason: 'Test cheque bounce reversal',
        idempotencyKey: `rev-${uniqueSuffix}`,
      }),
    });
    assert.equal(revRes.status, 200, 'Explicit payment reversal must succeed');
    const revJson = await revRes.json();
    assert.equal(revJson.transaction.status, 'REVERSED');
    assert.equal(revJson.student.balanceFeePaise, 300000, 'Reversal of ₹3,000 must restore ₹3,000 balance');
    console.log('✓ Admission fee math, duplicate idempotency, FOR UPDATE concurrency & explicit reversal verified.');

    // [4] Student Edit + Better Auth Scrypt Portal Credentials Provisioning + LocalStorage Safe Import
    console.log('\n[TEST 4] Verifying Edit Student, hashed Student Portal login & safe localStorage import...');
    const credRes = await fetch(`${baseUrl}/api/erp/students/${createdStudentId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        action: 'UPDATE_PORTAL_CREDENTIALS',
        portalLoginId: testAdmNo,
        portalPassword: 'NewStuPass@99',
      }),
    });
    assert.equal(credRes.status, 200, 'Updating student portal credentials must return 200');

    const newStuLogin = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        studentUserId: testAdmNo,
        password: 'NewStuPass@99',
      }),
    });
    assert.equal(newStuLogin.status, 200, 'Newly provisioned student portal credentials must authenticate via Better Auth');

    // Verify localStorage import endpoint rejects/ignores foreign tenant rows safely
    const impRes = await fetch(`${baseUrl}/api/erp/import-local`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        data: {
          educore_students: [
            { institutionId: DPC_ID, admissionNumber: 'MALICIOUS-DPC', firstName: 'Evil', className: 'Class 10' },
          ],
        },
      }),
    });
    assert.equal(impRes.status, 200);
    const impJson = await impRes.json();
    assert.equal(impJson.summary.studentsImported, 0, 'Foreign-tenant records in localStorage bundle must be ignored');

    // Verify student account id for cleanup
    const stuRowRes = await ownerPool.query(`SELECT portal_user_id FROM students WHERE id = $1`, [createdStudentId]);
    createdPortalUserId = stuRowRes.rows[0]?.portal_user_id || null;

    // Verify DELETE /api/erp/students/[id] blocks deletion when payment history exists (409)
    const delPaidRes = await fetch(`${baseUrl}/api/erp/students/${createdStudentId}`, {
      method: 'DELETE',
      headers: { cookie: adminCookie, origin: baseUrl },
    });
    assert.equal(delPaidRes.status, 409, 'Deleting a student with payment history must return 409 Conflict');

    // Verify zero-payment student delete works cleanly (200)
    const delTargetStuRes = await fetch(`${baseUrl}/api/erp/students`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        admissionNumber: `${testAdmNo}-DEL`,
        rollNumber: '998',
        firstName: 'Delete',
        lastName: 'Target',
        className: 'B.Tech CS',
        sectionName: 'Sem 1',
        parentName: 'Parent Del',
        parentPhone: '9000000001',
        academicYear: '2026-2027',
        baseAnnualFeePaise: 500000,
        discountPaise: 0,
      }),
    });
    assert.equal(delTargetStuRes.status, 201, 'Disposable student creation must return 201');
    const delTargetStu = (await delTargetStuRes.json()).student;

    const delCleanRes = await fetch(`${baseUrl}/api/erp/students/${delTargetStu.id}`, {
      method: 'DELETE',
      headers: { cookie: adminCookie, origin: baseUrl },
    });
    assert.equal(delCleanRes.status, 200, 'Deleting zero-payment student must return 200');
    const checkGone = await ownerPool.query(`SELECT id FROM students WHERE id = $1`, [delTargetStu.id]);
    assert.equal(checkGone.rows.length, 0, 'Deleted student must be removed from database');

    // Verify REGISTER_TEACHER & DELETE_TEACHER via /api/erp/academics
    const addTeacherRes = await fetch(`${baseUrl}/api/erp/academics`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        action: 'REGISTER_TEACHER',
        institutionId: KIMT_ID,
        fullName: 'Temp Faculty',
        email: `temp.faculty.${Date.now()}@kimt.edu.in`,
        phone: '9999999990',
        designation: 'Lecturer',
        department: 'Computer Science',
        academicYear: '2026-2027',
      }),
    });
    assert.equal(addTeacherRes.status, 200, 'REGISTER_TEACHER must return 200');
    const createdTeacherId = (await addTeacherRes.json()).teacher?.id;
    assert.ok(createdTeacherId, 'REGISTER_TEACHER must return teacher id');

    const delTeacherRes = await fetch(`${baseUrl}/api/erp/academics`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        action: 'DELETE_TEACHER',
        institutionId: KIMT_ID,
        teacherId: createdTeacherId,
      }),
    });
    assert.equal(delTeacherRes.status, 200, 'DELETE_TEACHER must return 200');
    const checkTeacherGone = await ownerPool.query(`SELECT id FROM teachers WHERE id = $1`, [createdTeacherId]);
    assert.equal(checkTeacherGone.rows.length, 0, 'Deleted teacher must be removed from database');

    console.log('✓ Student credentials provisioning, delete guards, teacher deletion & safe bundle import verified.');
    console.log('\n================================================================');
    console.log(' ALL PHASE 2 ACADEMIC, FINANCIAL ACID & RLS TESTS PASSED');
    console.log('================================================================');
  } finally {
    // Cleanup temporary test rows via ownerPool so dev DB remains clean for repeat runs
    if (createdStudentId) {
      await ownerPool.query(`DELETE FROM payment_reversals WHERE student_id = $1`, [createdStudentId]).catch(() => {});
      await ownerPool.query(`DELETE FROM receipts WHERE student_id = $1`, [createdStudentId]).catch(() => {});
      await ownerPool.query(`DELETE FROM payments WHERE student_id = $1`, [createdStudentId]).catch(() => {});
      await ownerPool.query(`DELETE FROM enrollments WHERE student_id = $1`, [createdStudentId]).catch(() => {});
      await ownerPool.query(`DELETE FROM students WHERE id = $1`, [createdStudentId]).catch(() => {});
    }
    if (createdPortalUserId) {
      await ownerPool.query(`DELETE FROM "user" WHERE "id" = $1`, [createdPortalUserId]).catch(() => {});
    }
    await ownerPool.end();
    await appPool.end();
  }
}

main().catch((err) => {
  console.error('\nPHASE 2 TEST FAILED:', err);
  process.exit(1);
});
